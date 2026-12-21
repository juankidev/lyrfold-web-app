import { inject } from '@angular/core';
import { delay, Observable, of, throwError } from 'rxjs';

import { MockDb } from '../../../../core/mock/mock-db';
import { TranscriptionJobClient } from './transcription-job.client';
import { JobStatus, TranscriptionJob } from '../transcription.model';

/** Demo timeline: how long after starting a job is queued, then processing, then completed. */
const QUEUED_MS = 1500;
const PROCESSING_MS = 4500;

interface Started {
  readonly pageId: string;
  readonly at: number;
}

/**
 * Development stand-in for `TranscriptionJobClient` until the backend exists.
 * A job moves queued → processing → completed by the clock, like a real one would.
 */
export class InMemoryTranscriptionJobClient extends TranscriptionJobClient {
  private readonly db = inject(MockDb);
  private readonly started = new Map<string, Started>();
  private nextId = 1;

  override start(pageId: string): Observable<TranscriptionJob> {
    const id = `job-${this.nextId++}`;
    this.started.set(id, { pageId, at: Date.now() });
    return of(this.snapshot(id)).pipe(delay(250));
  }

  override get(jobId: string): Observable<TranscriptionJob> {
    if (!this.started.has(jobId)) return throwError(() => new Error(`Unknown job ${jobId}`));
    return of(this.snapshot(jobId)).pipe(delay(150));
  }

  private snapshot(id: string): TranscriptionJob {
    const { pageId, at } = this.started.get(id)!;
    const elapsed = Date.now() - at;
    const status: JobStatus =
      elapsed < QUEUED_MS
        ? 'queued'
        : elapsed < QUEUED_MS + PROCESSING_MS
          ? 'processing'
          : 'completed';
    if (status === 'completed') {
      const poemId = this.db.poemOf(pageId);
      if (poemId) this.db.markTranscribed(poemId);
    }
    return { id, pageId, status, error: null, attempts: 1 };
  }
}
