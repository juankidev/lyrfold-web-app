import { HttpErrorResponse } from '@angular/common/http';
import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin, of, retry, Subscription, switchMap, takeWhile, tap, timer } from 'rxjs';

import { apiErrorCode } from '../../../../shared/utils/api-error';
import { TranscriptionJobClient } from '../../data/transcription-job/transcription-job.client';
import { ManuscriptPagesClient } from '../../data/review/review.clients';
import { JobStatus, TranscriptionJob } from '../../data/transcription.model';

export type ProcessingPhase =
  'starting' | 'reading' | 'preparing' | 'failed' | 'noPages' | 'notFound';

/** Failures the screen has its own message for. Anything else is shown as `generic`. */
const FAILURE_REASONS = [
  'TRANSCRIPTION_FAILED',
  'PROVIDER_UNAVAILABLE',
  'PROVIDER_NOT_CONFIGURED',
  'NO_TEXT_FOUND',
  'IMAGE_UNAVAILABLE',
  'QUEUE_UNAVAILABLE',
] as const;
export type FailureReason = (typeof FAILURE_REASONS)[number] | 'generic';

/** Reasons a new photo can fix, so the screen offers to add one. */
export const NEEDS_NEW_PHOTO: readonly FailureReason[] = ['NO_TEXT_FOUND', 'IMAGE_UNAVAILABLE'];

/** How often a running job is asked for its state. The user is told it "can take a minute". */
export const POLL_MS = 2000;
/** Pause on "Preparing your review" so the last step is seen before moving on. */
export const PREPARING_MS = 900;
/** Consecutive failed polls tolerated before giving up (a flaky connection is not a failed reading). */
const POLL_RETRIES = 3;

/** How much of its page's work a job in each state counts for. The API reports no percentage. */
const WEIGHT: Record<JobStatus, number> = { queued: 0.1, processing: 0.5, completed: 1, failed: 0 };

const isFinished = (job: TranscriptionJob) => job.status === 'completed' || job.status === 'failed';

/** State of the processing screen. Provided by the route, so it lives and dies with it. */
@Injectable()
export class ProcessingStore {
  private readonly pagesClient = inject(ManuscriptPagesClient);
  private readonly jobsClient = inject(TranscriptionJobClient);
  private readonly destroyRef = inject(DestroyRef);

  private poemId = '';
  private onDone: () => void = () => undefined;
  private polling: Subscription | null = null;

  readonly phase = signal<ProcessingPhase>('starting');
  readonly jobs = signal<readonly TranscriptionJob[]>([]);
  /** Code of an API error that stopped the jobs from even starting (e.g. the queue is down). */
  private readonly startError = signal<string | null>(null);

  /** True while a page is read again because the provider was busy: it can take minutes. */
  readonly retrying = computed(() =>
    this.jobs().some((job) => !isFinished(job) && job.attempts > 1),
  );

  /** Why it failed, as a code the page can translate. `generic` when the cause is unknown. */
  readonly failureReason = computed<FailureReason>(() => {
    const code =
      this.startError() ?? this.jobs().find((job) => job.status === 'failed')?.error ?? null;
    return (FAILURE_REASONS as readonly (string | null)[]).includes(code)
      ? (code as FailureReason)
      : 'generic';
  });

  /** 0 to 1. Starts a little above zero so the bar never looks stuck at the beginning. */
  readonly progress = computed(() => {
    const phase = this.phase();
    if (phase === 'preparing') return 1;
    const jobs = this.jobs();
    if (jobs.length === 0) return 0.05;
    const done = jobs.reduce((sum, job) => sum + WEIGHT[job.status], 0) / jobs.length;
    return Math.max(0.05, done);
  });

  /** Reads the poem's pages, starts one job per page, and calls `onDone` once all are read. */
  load(poemId: string, onDone: () => void): void {
    this.poemId = poemId;
    this.onDone = onDone;
    this.phase.set('starting');
    this.startError.set(null);
    this.pagesClient
      .list(poemId)
      .pipe(
        switchMap((pages) =>
          pages.length === 0
            ? of([])
            : forkJoin(pages.map((page) => this.jobsClient.start(page.id))),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (jobs) => (jobs.length === 0 ? this.phase.set('noPages') : this.track(jobs)),
        error: (err: unknown) => {
          this.startError.set(apiErrorCode(err));
          this.phase.set(
            err instanceof HttpErrorResponse && err.status === 404 ? 'notFound' : 'failed',
          );
        },
      });
  }

  /**
   * Tries again after a failure: only the pages whose reading failed are started again (the
   * finished ones are kept); after a lost connection the jobs already running are followed
   * again; and if nothing had started yet, it starts from the beginning.
   */
  retry(): void {
    if (this.phase() !== 'failed') return;
    if (this.jobs().length === 0) {
      this.load(this.poemId, this.onDone);
      return;
    }
    const failed = this.jobs().filter((job) => job.status === 'failed');
    if (failed.length === 0) {
      this.track(this.jobs());
      return;
    }
    this.phase.set('starting');
    this.startError.set(null);
    forkJoin(failed.map((job) => this.jobsClient.start(job.pageId)))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (restarted) =>
          this.track(
            this.jobs().map((job) => restarted.find((r) => r.pageId === job.pageId) ?? job),
          ),
        error: (err: unknown) => {
          this.startError.set(apiErrorCode(err));
          this.phase.set('failed');
        },
      });
  }

  private track(jobs: readonly TranscriptionJob[]): void {
    this.jobs.set(jobs);
    this.polling?.unsubscribe();
    if (jobs.every(isFinished)) {
      this.finish();
      return;
    }
    this.phase.set('reading');
    this.polling = timer(POLL_MS, POLL_MS)
      .pipe(
        switchMap(() =>
          forkJoin(
            this.jobs().map((job) => (isFinished(job) ? of(job) : this.jobsClient.get(job.id))),
          ),
        ),
        tap((latest) => this.jobs.set(latest)),
        takeWhile((latest) => !latest.every(isFinished), true),
        retry({ count: POLL_RETRIES, delay: POLL_MS }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        complete: () => this.finish(),
        error: () => this.phase.set('failed'),
      });
  }

  private finish(): void {
    if (this.jobs().some((job) => job.status === 'failed')) {
      this.phase.set('failed');
      return;
    }
    this.phase.set('preparing');
    timer(PREPARING_MS)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.onDone());
  }
}
