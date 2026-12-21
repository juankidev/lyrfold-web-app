import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { API_CONFIG } from '../../../../core/api/api-config';
import { ManuscriptPagesClient } from '../../data/review/review.clients';
import { TranscriptionJobClient } from '../../data/transcription-job/transcription-job.client';
import { JobStatus, ManuscriptPage, TranscriptionJob } from '../../data/transcription.model';
import { POLL_MS, PREPARING_MS, ProcessingStore } from './processing.store';

const page = (id: string, n: number): ManuscriptPage => ({
  id,
  pageNumber: n,
  imageUrl: null,
  rotation: 0,
  crop: null,
});

class FakePages extends ManuscriptPagesClient {
  result: Observable<ManuscriptPage[]> = of([page('a', 1), page('b', 2)]);
  override list(): Observable<ManuscriptPage[]> {
    return this.result;
  }
}

/** Each page follows a script of states; every `get` moves it one step forward. */
class FakeJobs extends TranscriptionJobClient {
  scripts = new Map<string, JobStatus[]>();
  started: string[] = [];
  pollFailures = 0;
  errors = new Map<string, string>();
  /** Attempts a job reports while it is not finished (1 unless a test says it is retrying). */
  attempts = new Map<string, number>();
  private position = new Map<string, number>();

  override start(pageId: string): Observable<TranscriptionJob> {
    this.started.push(pageId);
    this.position.set(`job-${pageId}`, 0);
    return of({ id: `job-${pageId}`, pageId, status: 'queued', error: null, attempts: 0 });
  }

  override get(jobId: string): Observable<TranscriptionJob> {
    if (this.pollFailures > 0) {
      this.pollFailures--;
      return throwError(() => new Error('offline'));
    }
    const pageId = jobId.replace('job-', '');
    const script = this.scripts.get(pageId) ?? ['completed'];
    const at = Math.min(this.position.get(jobId)!, script.length - 1);
    this.position.set(jobId, at + 1);
    const status = script[at];
    const error = status === 'failed' ? (this.errors.get(pageId) ?? null) : null;
    return of({ id: jobId, pageId, status, error, attempts: this.attempts.get(pageId) ?? 1 });
  }
}

function setup() {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      { provide: API_CONFIG, useValue: { baseUrl: '/api/v1', useMock: false } },
      { provide: ManuscriptPagesClient, useClass: FakePages },
      { provide: TranscriptionJobClient, useClass: FakeJobs },
      ProcessingStore,
    ],
  });
  return {
    store: TestBed.inject(ProcessingStore),
    pages: TestBed.inject(ManuscriptPagesClient) as FakePages,
    jobs: TestBed.inject(TranscriptionJobClient) as FakeJobs,
  };
}

describe('ProcessingStore', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('starts one job per page and shows that it is reading', () => {
    const { store, jobs } = setup();

    store.load('p1', () => undefined);

    expect(jobs.started).toEqual(['a', 'b']);
    expect(store.phase()).toBe('reading');
    expect(store.progress()).toBeGreaterThan(0);
    expect(store.progress()).toBeLessThan(1);
  });

  it('says it is retrying only while a job that took more than one attempt is unfinished', () => {
    vi.useFakeTimers();
    const { store, jobs } = setup();
    jobs.scripts.set('a', ['processing', 'processing', 'completed']);
    jobs.attempts.set('a', 3); // the provider was busy twice

    store.load('p1', () => undefined);
    expect(store.retrying()).toBe(false); // just started: nothing is being retried yet

    vi.advanceTimersByTime(POLL_MS);
    expect(store.retrying()).toBe(true);

    vi.advanceTimersByTime(POLL_MS * 3);
    expect(store.retrying()).toBe(false); // finished: nothing left to retry
  });

  it('does not say it is retrying for a normal first attempt', () => {
    vi.useFakeTimers();
    const { store, jobs } = setup();
    jobs.scripts.set('a', ['processing', 'processing', 'completed']);

    store.load('p1', () => undefined);
    vi.advanceTimersByTime(POLL_MS);

    expect(store.retrying()).toBe(false);
  });

  it('says so when the poem has no pages, and starts nothing', () => {
    const { store, pages, jobs } = setup();
    pages.result = of([]);

    store.load('p1', () => undefined);

    expect(store.phase()).toBe('noPages');
    expect(jobs.started).toEqual([]);
  });

  it('tells a missing poem apart from a failure', () => {
    const { store, pages } = setup();
    pages.result = throwError(() => new HttpErrorResponse({ status: 404 }));
    store.load('nope', () => undefined);
    expect(store.phase()).toBe('notFound');

    pages.result = throwError(() => new HttpErrorResponse({ status: 500 }));
    store.load('p1', () => undefined);
    expect(store.phase()).toBe('failed');
  });

  it('moves progress forward as the jobs advance and never passes 1', () => {
    const { store, jobs } = setup();
    jobs.scripts.set('a', ['processing', 'completed']);
    jobs.scripts.set('b', ['queued', 'processing', 'completed']);
    store.load('p1', () => undefined);
    const seen = [store.progress()];

    vi.advanceTimersByTime(POLL_MS);
    seen.push(store.progress());
    vi.advanceTimersByTime(POLL_MS);
    seen.push(store.progress());

    expect(seen[1]).toBeGreaterThan(seen[0]);
    expect(seen[2]).toBeGreaterThan(seen[1]);
    expect(Math.max(...seen)).toBeLessThanOrEqual(1);
  });

  it('prepares the review when every job is done, then continues once', () => {
    const { store } = setup();
    const done = vi.fn();
    store.load('p1', done);

    vi.advanceTimersByTime(POLL_MS);

    expect(store.phase()).toBe('preparing');
    expect(store.progress()).toBe(1);
    expect(done).not.toHaveBeenCalled();

    vi.advanceTimersByTime(PREPARING_MS);
    vi.advanceTimersByTime(POLL_MS * 5);

    expect(done).toHaveBeenCalledTimes(1);
  });

  it('keeps waiting while any page is still being read', () => {
    const { store, jobs } = setup();
    jobs.scripts.set('b', ['processing', 'processing', 'completed']);
    const done = vi.fn();
    store.load('p1', done);

    vi.advanceTimersByTime(POLL_MS);
    expect(store.phase()).toBe('reading');

    vi.advanceTimersByTime(POLL_MS * 2 + PREPARING_MS);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('stops on a failed page without continuing to the review', () => {
    const { store, jobs } = setup();
    jobs.scripts.set('b', ['failed']);
    const done = vi.fn();
    store.load('p1', done);

    vi.advanceTimersByTime(POLL_MS + PREPARING_MS * 3);

    expect(store.phase()).toBe('failed');
    expect(done).not.toHaveBeenCalled();
  });

  it('explains a failed page with its error code', () => {
    const { store, jobs } = setup();
    jobs.scripts.set('b', ['failed']);
    jobs.errors.set('b', 'NO_TEXT_FOUND');
    store.load('p1', () => undefined);

    vi.advanceTimersByTime(POLL_MS);

    expect(store.failureReason()).toBe('NO_TEXT_FOUND');
  });

  it('shows a generic reason for a code it does not know, or none', () => {
    const { store, jobs } = setup();
    jobs.scripts.set('b', ['failed']);
    jobs.errors.set('b', 'SOMETHING_NEW');
    store.load('p1', () => undefined);

    vi.advanceTimersByTime(POLL_MS);

    expect(store.failureReason()).toBe('generic');
  });

  it('explains it when the jobs could not even be started (queue down)', () => {
    const { store, pages } = setup();
    pages.result = throwError(
      () => new HttpErrorResponse({ status: 503, error: { error: { code: 'QUEUE_UNAVAILABLE' } } }),
    );

    store.load('p1', () => undefined);

    expect(store.phase()).toBe('failed');
    expect(store.failureReason()).toBe('QUEUE_UNAVAILABLE');
  });

  it('retries only the failed pages and carries on to the review', () => {
    const { store, jobs } = setup();
    jobs.scripts.set('b', ['failed']);
    const done = vi.fn();
    store.load('p1', done);
    vi.advanceTimersByTime(POLL_MS);
    expect(store.phase()).toBe('failed');

    jobs.scripts.set('b', ['processing', 'completed']);
    store.retry();

    expect(jobs.started).toEqual(['a', 'b', 'b']);
    expect(store.phase()).toBe('reading');

    vi.advanceTimersByTime(POLL_MS * 2 + PREPARING_MS);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('survives a few failed polls and keeps going', () => {
    const { store, jobs } = setup();
    const done = vi.fn();
    store.load('p1', done);
    jobs.pollFailures = 2;

    vi.advanceTimersByTime(POLL_MS * 4 + PREPARING_MS);

    expect(done).toHaveBeenCalledTimes(1);
  });

  it('gives up when polling keeps failing', () => {
    const { store, jobs } = setup();
    const done = vi.fn();
    store.load('p1', done);
    jobs.pollFailures = 100;

    vi.advanceTimersByTime(POLL_MS * 10);

    expect(store.phase()).toBe('failed');
    expect(done).not.toHaveBeenCalled();
  });

  it('does nothing on retry while it is still working', () => {
    const { store, jobs } = setup();
    store.load('p1', () => undefined);

    store.retry();

    expect(jobs.started).toEqual(['a', 'b']);
  });

  it('follows the running jobs again after a lost connection, without starting new ones', () => {
    const { store, jobs } = setup();
    const done = vi.fn();
    store.load('p1', done);
    jobs.pollFailures = 100;
    vi.advanceTimersByTime(POLL_MS * 10);
    expect(store.phase()).toBe('failed');

    jobs.pollFailures = 0;
    store.retry();
    vi.advanceTimersByTime(POLL_MS + PREPARING_MS);

    expect(jobs.started).toEqual(['a', 'b']);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('starts from the beginning when the first load failed', () => {
    const { store, pages, jobs } = setup();
    pages.result = throwError(() => new HttpErrorResponse({ status: 500 }));
    store.load('p1', () => undefined);
    expect(store.phase()).toBe('failed');

    pages.result = of([page('a', 1)]);
    store.retry();

    expect(jobs.started).toEqual(['a']);
    expect(store.phase()).toBe('reading');
  });
});
