import { HttpErrorResponse } from '@angular/common/http';
import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { last, of, switchMap, takeWhile, timer } from 'rxjs';

import { apiErrorCode } from '../../../../shared/utils/api-error';
import { ExportClient } from '../../data/export/export.client';
import { ReviewPoemClient } from '../../data/review/review.clients';
import { ExportRequest, PoemExport, ReviewPoem } from '../../data/transcription.model';

/** Failures the export screen has its own message for. Anything else is shown as `generic`. */
const EXPORT_REASONS = ['NOTHING_TO_EXPORT', 'QUEUE_UNAVAILABLE', 'EXPORT_FAILED'] as const;
export type ExportFailureReason = (typeof EXPORT_REASONS)[number] | 'generic';

export type ExportPhase = 'loading' | 'ready' | 'exporting' | 'exportFailed' | 'notFound' | 'failed';

/** How often the screen asks whether the document is ready. */
export const POLL_MS = 1000;

/** State of the export screen. Provided by the route, so it lives and dies with it. */
@Injectable()
export class ExportStore {
  private readonly poems = inject(ReviewPoemClient);
  private readonly exports = inject(ExportClient);
  private readonly destroyRef = inject(DestroyRef);

  private poemId = '';

  readonly phase = signal<ExportPhase>('loading');
  readonly poem = signal<ReviewPoem | null>(null);
  private readonly failureCode = signal<string | null>(null);

  /** Why preparing the file failed, as a code the page can translate. */
  readonly failureReason = computed<ExportFailureReason>(() => {
    const code = this.failureCode();
    return EXPORT_REASONS.includes(code as (typeof EXPORT_REASONS)[number])
      ? (code as ExportFailureReason)
      : 'generic';
  });

  load(poemId: string): void {
    this.poemId = poemId;
    this.phase.set('loading');
    this.poems
      .get(poemId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (poem) => {
          this.poem.set(poem);
          this.phase.set('ready');
        },
        error: (error: unknown) =>
          this.phase.set(error instanceof HttpErrorResponse && error.status === 404 ? 'notFound' : 'failed'),
      });
  }

  /** Asks for the document, waits until it is ready, and hands it to `onReady` (which saves it). */
  download(request: ExportRequest, onReady: (file: PoemExport) => void): void {
    const phase = this.phase();
    if (phase !== 'ready' && phase !== 'exportFailed') return;
    this.phase.set('exporting');
    this.failureCode.set(null);
    this.exports
      .create(this.poemId, request)
      .pipe(
        switchMap((created) =>
          created.status === 'pending'
            ? timer(POLL_MS, POLL_MS).pipe(
                switchMap(() => this.exports.get(created.id)),
                takeWhile((current) => current.status === 'pending', true),
              )
            : of(created),
        ),
        last(),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (file) => {
          if (file.status === 'ready' && file.downloadUrl) {
            this.phase.set('ready');
            onReady(file);
          } else {
            this.failureCode.set(file.error);
            this.phase.set('exportFailed');
          }
        },
        error: (error: unknown) => {
          this.failureCode.set(apiErrorCode(error));
          this.phase.set('exportFailed');
        },
      });
  }
}
