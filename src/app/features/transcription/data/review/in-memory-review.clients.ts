import { HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { delay, Observable, of, throwError } from 'rxjs';

import { MockDb } from '../../../../core/mock/mock-db';

import { ManuscriptPagesClient, ReviewPoemClient, TranscriptionClient } from './review.clients';
import { sameSpans } from '../../../../shared/utils/rich-text';
import {
  ManuscriptPage,
  PoemStatus,
  ReviewPoem,
  Transcription,
  TranscriptionSave,
  UncertainSpan,
} from '../transcription.model';
import { PoemPatchDto } from '../transcription.dto';

/**
 * Development stand-ins for the review clients until the backend exists.
 * The first poem has a sample transcription, and so does any poem that went through the
 * processing screen in this session; the rest show the "no transcription yet" state.
 */

const CONTENT = [
  'Te busqué entre los silencios,',
  'y el silencio me nombró.',
  'Eras agua en las manos',
  'y yo, apenas, un cántaro.',
  '',
  'Si vuelves, que sea de noche,',
  'cuando el mundo se calla.',
].join('\n');

function span(word: string, alternatives: string[]): UncertainSpan {
  const start = CONTENT.indexOf(word);
  return { start, end: start + word.length, alternatives };
}

const SEED: Transcription = {
  id: 't-p1-1',
  poemId: 'p1',
  versionNumber: 1,
  status: 'draft',
  source: 'ai',
  content: CONTENT,
  uncertainSpans: [
    span('nombró', ['nombre', 'hombre', 'sombra']),
    span('cántaro', ['cántara', 'cantor']),
  ],
  formatSpans: [],
  createdAt: '2026-12-03T09:02:00Z',
};

const POEMS: Record<string, { title: string; status: PoemStatus }> = {
  p1: { title: 'Te busqué entre los silencios', status: 'in_review' },
  p2: { title: 'Lluvia de noviembre', status: 'completed' },
  p3: { title: 'Carta sin remitente', status: 'draft' },
  p4: { title: 'Después de la tormenta', status: 'completed' },
  p5: { title: 'Hilo de agua', status: 'in_review' },
  p6: { title: 'Casa vacía', status: 'draft' },
  p7: { title: 'Marea', status: 'completed' },
  p8: { title: 'Sin título, cuaderno 2', status: 'archived' },
};

export class InMemoryTranscriptionClient extends TranscriptionClient {
  private readonly db = inject(MockDb);
  /** Versions by poem, newest first. Lives as long as the route that provides this client. */
  private readonly versions = new Map<string, Transcription[]>();

  override list(poemId: string): Observable<Transcription[]> {
    return of([...this.versionsOf(poemId)]).pipe(delay(250));
  }

  /** Idempotent like the API: the first call creates the empty manual version, later calls return the newest one. */
  override startManual(poemId: string): Observable<Transcription> {
    const existing = this.versionsOf(poemId);
    if (existing.length > 0) return of(existing[0]).pipe(delay(150));
    const created: Transcription = {
      id: `t-${poemId}-1`,
      poemId,
      versionNumber: 1,
      status: 'draft',
      source: 'manual',
      content: '',
      uncertainSpans: [],
      formatSpans: [],
      createdAt: new Date().toISOString(),
    };
    this.versions.set(poemId, [created]);
    return of(created).pipe(delay(150));
  }

  /**
   * Mimics what the backend is assumed to do: changing the text of the reading by the AI
   * creates a new "mixed" version; later edits update that version in place.
   */
  override save(id: string, patch: TranscriptionSave): Observable<Transcription> {
    const found = this.find(id);
    if (!found) return throwError(() => new HttpErrorResponse({ status: 404 }));
    const { list, current } = found;
    // ASSUMPTION: a formatting-only change counts as a change too, like a text change does.
    // Omitting `formatSpans` keeps the stored formatting; an empty list clears it.
    const formatSpans = patch.formatSpans ?? current.formatSpans;
    const changed =
      (patch.content !== undefined && patch.content !== current.content) ||
      (patch.formatSpans !== undefined && !sameSpans(patch.formatSpans, current.formatSpans));
    let saved: Transcription;
    if (changed && current.source === 'ai') {
      saved = {
        ...current,
        id: `t-${current.poemId}-${current.versionNumber + 1}`,
        versionNumber: current.versionNumber + 1,
        source: 'mixed',
        status: patch.status ?? 'draft',
        content: patch.content ?? current.content,
        uncertainSpans: [], // the offsets no longer match the edited text
        formatSpans,
        createdAt: new Date().toISOString(),
      };
      list.unshift(saved);
    } else {
      saved = {
        ...current,
        content: patch.content ?? current.content,
        status: patch.status ?? current.status,
        formatSpans,
      };
      list[list.indexOf(current)] = saved;
    }
    return of(saved).pipe(delay(300));
  }

  override finalize(id: string): Observable<Transcription> {
    const found = this.find(id);
    if (!found) return throwError(() => new HttpErrorResponse({ status: 404 }));
    const saved: Transcription = { ...found.current, status: 'final' };
    found.list[found.list.indexOf(found.current)] = saved;
    return of(saved).pipe(delay(300));
  }

  /** The first poem, and any poem whose pages were "transcribed" in this session, have the sample text. */
  private versionsOf(poemId: string): Transcription[] {
    let list = this.versions.get(poemId);
    if (!list && (poemId === SEED.poemId || this.db.isTranscribed(poemId))) {
      list = [{ ...SEED, id: `t-${poemId}-1`, poemId, createdAt: new Date().toISOString() }];
      this.versions.set(poemId, list);
    }
    return list ?? [];
  }

  private find(id: string): { list: Transcription[]; current: Transcription } | null {
    for (const list of this.versions.values()) {
      const current = list.find((version) => version.id === id);
      if (current) return { list, current };
    }
    return null;
  }
}

export class InMemoryManuscriptPagesClient extends ManuscriptPagesClient {
  private readonly db = inject(MockDb);

  override list(poemId: string): Observable<ManuscriptPage[]> {
    const pages = this.db.list(poemId).map((page) => ({
      id: page.id,
      pageNumber: page.pageNumber,
      imageUrl: page.imageUrl,
      rotation: page.rotation,
      crop: page.crop,
    }));
    return of(pages).pipe(delay(150));
  }
}

export class InMemoryReviewPoemClient extends ReviewPoemClient {
  private readonly db = inject(MockDb);

  override get(poemId: string): Observable<ReviewPoem> {
    const createdTitle = this.db.createdPoemTitle(poemId);
    const base =
      POEMS[poemId] ??
      (createdTitle === null ? undefined : { title: createdTitle, status: 'draft' as const });
    if (!base) {
      return throwError(() => new HttpErrorResponse({ status: 404 }));
    }
    return of({ id: poemId, language: null, ...base, ...this.db.poemPatch(poemId) }).pipe(
      delay(150),
    );
  }

  override update(poemId: string, patch: PoemPatchDto): Observable<ReviewPoem> {
    this.db.patchPoem(poemId, patch);
    return this.get(poemId);
  }
}
