import { inject } from '@angular/core';
import { delay, Observable, of, switchMap, throwError } from 'rxjs';

import { ExportClient } from './export.client';
import { TranscriptionClient } from '../review/review.clients';
import { PoemExport } from '../transcription.model';

/** Demo timeline: how long an export stays pending. */
const PREPARING_MS = 1800;

interface Prepared {
  readonly url: string;
  readonly filename: string;
  readonly at: number;
}

/**
 * Development stand-in for `ExportClient` until the backend exists.
 * It does not build a real DOCX or PDF: the demo file is the poem as plain text (`.txt`),
 * so it opens anywhere and never looks like a broken Word or PDF document.
 */
export class InMemoryExportClient extends ExportClient {
  private readonly transcriptions = inject(TranscriptionClient);
  private readonly prepared = new Map<string, Prepared>();
  private nextId = 1;

  override create(poemId: string): Observable<PoemExport> {
    return this.transcriptions.latest(poemId).pipe(
      switchMap((latest) => {
        if (!latest) return throwError(() => new Error('Nothing to export'));
        const blob = new Blob([latest.content], { type: 'text/plain;charset=utf-8' });
        const id = `export-${this.nextId++}`;
        this.prepared.set(id, {
          url: URL.createObjectURL(blob),
          filename: `poem-${poemId}.txt`,
          at: Date.now(),
        });
        return of(this.snapshot(id)).pipe(delay(250));
      }),
    );
  }

  override get(exportId: string): Observable<PoemExport> {
    if (!this.prepared.has(exportId))
      return throwError(() => new Error(`Unknown export ${exportId}`));
    return of(this.snapshot(exportId)).pipe(delay(150));
  }

  private snapshot(id: string): PoemExport {
    const { url, filename, at } = this.prepared.get(id)!;
    const ready = Date.now() - at >= PREPARING_MS;
    return {
      id,
      status: ready ? 'ready' : 'pending',
      downloadUrl: ready ? url : null,
      filename: ready ? filename : null,
      error: null,
    };
  }
}
