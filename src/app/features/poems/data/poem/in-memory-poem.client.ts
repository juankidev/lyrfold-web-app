import { HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { delay, map, Observable, of, throwError } from 'rxjs';

import { MockDb } from '../../../../core/mock/mock-db';

import { PoemSummaryDto } from '../poem.dto';
import { CreatedPoem, PoemDetail, PoemStatus, PoemSummary } from '../poem.model';
import { PoemClient } from './poem.client';
import { toPoemSummary } from './poem.mapper';

const SEED: readonly PoemSummaryDto[] = [
  {
    id: 'p1',
    title: 'Te busqué entre los silencios',
    status: 'in_review',
    page_count: 2,
    cover_image_url: null,
    updated_at: '2026-12-03T10:00:00Z',
  },
  {
    id: 'p2',
    title: 'Lluvia de noviembre',
    status: 'completed',
    page_count: 1,
    cover_image_url: null,
    updated_at: '2026-11-28T10:00:00Z',
  },
  {
    id: 'p3',
    title: 'Carta sin remitente',
    status: 'draft',
    page_count: 3,
    cover_image_url: null,
    updated_at: '2026-11-21T10:00:00Z',
  },
  {
    id: 'p4',
    title: 'Después de la tormenta',
    status: 'completed',
    page_count: 1,
    cover_image_url: null,
    updated_at: '2026-11-14T10:00:00Z',
  },
  {
    id: 'p5',
    title: 'Hilo de agua',
    status: 'in_review',
    page_count: 2,
    cover_image_url: null,
    updated_at: '2026-11-09T10:00:00Z',
  },
  {
    id: 'p6',
    title: 'Casa vacía',
    status: 'draft',
    page_count: 1,
    cover_image_url: null,
    updated_at: '2026-11-02T10:00:00Z',
  },
  {
    id: 'p7',
    title: 'Marea',
    status: 'completed',
    page_count: 1,
    cover_image_url: null,
    updated_at: '2026-10-25T10:00:00Z',
  },
  {
    id: 'p8',
    title: 'Sin título, cuaderno 2',
    status: 'archived',
    page_count: 4,
    cover_image_url: null,
    updated_at: '2026-10-11T10:00:00Z',
  },
];

/**
 * Development stand-in for `PoemClient` until the backend exists.
 * Selected with `useMock` in `API_CONFIG`; it is the only place this demo data lives.
 * It keeps poems in memory, so a poem created in this session shows up in the library.
 */
export class InMemoryPoemClient extends PoemClient {
  private readonly poems: PoemSummaryDto[] = [...SEED];
  private nextId = SEED.length + 1;

  private readonly pagesDb = inject(MockDb);

  override list(): Observable<PoemSummary[]> {
    return of(this.poems).pipe(
      delay(250),
      // Pages added on the capture screen show up in the card's page count.
      map((items) =>
        items.map((item) =>
          toPoemSummary({
            ...item,
            ...this.pagesDb.poemPatch(item.id),
            page_count: this.pagesDb.count(item.id) ?? item.page_count,
          }),
        ),
      ),
    );
  }

  override get(id: string): Observable<PoemDetail> {
    const poem = this.poems.find((p) => p.id === id);
    if (!poem) {
      return throwError(() => new HttpErrorResponse({ status: 404 })).pipe(delay(250));
    }
    return of({ id: poem.id, title: this.pagesDb.poemPatch(poem.id).title ?? poem.title }).pipe(
      delay(250),
    );
  }

  override setStatus(id: string, status: PoemStatus): Observable<PoemStatus> {
    const poem = this.poems.find((p) => p.id === id);
    if (!poem) {
      return throwError(() => new HttpErrorResponse({ status: 404 })).pipe(delay(250));
    }
    // Like the server: leaving the archive goes to what the content implies.
    const next =
      poem.status === 'archived' && status !== 'archived'
        ? (this.pagesDb.count(id) ?? poem.page_count) > 0
          ? 'in_review'
          : 'draft'
        : status;
    this.poems[this.poems.indexOf(poem)] = {
      ...poem,
      status: next,
      updated_at: new Date().toISOString(),
    };
    return of(next).pipe(delay(250));
  }

  override remove(id: string): Observable<void> {
    const index = this.poems.findIndex((p) => p.id === id);
    if (index === -1) {
      return throwError(() => new HttpErrorResponse({ status: 404 })).pipe(delay(250));
    }
    if (this.poems[index].status !== 'archived') {
      // Like the server: a poem is archived before it can be deleted.
      return throwError(
        () =>
          new HttpErrorResponse({ status: 409, error: { error: { code: 'POEM_NOT_ARCHIVED' } } }),
      ).pipe(delay(250));
    }
    this.poems.splice(index, 1);
    return of(undefined).pipe(delay(250));
  }

  override create(title: string): Observable<CreatedPoem> {
    const id = `p${this.nextId++}`;
    this.pagesDb.registerPoem(id, title);
    // New poems go first, like the real list ordered by last update.
    this.poems.unshift({
      id,
      title,
      status: 'draft',
      page_count: 0,
      cover_image_url: null,
      updated_at: new Date().toISOString(),
    });
    return of({ id }).pipe(delay(250));
  }
}
