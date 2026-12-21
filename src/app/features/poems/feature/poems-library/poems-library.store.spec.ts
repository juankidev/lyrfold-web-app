import { TestBed } from '@angular/core/testing';
import { Observable, of, Subject, throwError } from 'rxjs';
import { describe, expect, it } from 'vitest';

import { PoemClient } from '../../data/poem/poem.client';
import { PoemStatus, PoemSummary } from '../../data/poem.model';
import { PoemsLibraryStore } from './poems-library.store';

function poem(id: string, title: string, status: PoemStatus): PoemSummary {
  return { id, title, status, pageCount: 1, thumbnailUrl: null, updatedAt: new Date('2026-11-01') };
}

const POEMS = [
  poem('1', 'Te busqué entre los silencios', 'in_review'),
  poem('2', 'Lluvia de noviembre', 'completed'),
  poem('3', 'Hilo de agua', 'in_review'),
  poem('4', 'Marea', 'archived'),
];

function setup(list: () => Observable<PoemSummary[]>, extra: Partial<PoemClient> = {}) {
  TestBed.configureTestingModule({
    providers: [PoemsLibraryStore, { provide: PoemClient, useValue: { list, ...extra } }],
  });
  return TestBed.inject(PoemsLibraryStore);
}

describe('PoemsLibraryStore', () => {
  it('is loading until the poems arrive, then exposes them', () => {
    const response = new Subject<PoemSummary[]>();
    const store = setup(() => response);

    store.load();
    expect(store.loading()).toBe(true);

    response.next(POEMS);
    expect(store.loading()).toBe(false);
    expect(store.poems()).toHaveLength(4);
    expect(store.error()).toBe(false);
  });

  describe('isEmpty (first-poem empty state)', () => {
    it('is false until a load finishes, so it never flashes while loading', () => {
      const response = new Subject<PoemSummary[]>();
      const store = setup(() => response);
      expect(store.isEmpty()).toBe(false);

      store.load();
      expect(store.isEmpty()).toBe(false);

      response.next([]);
      expect(store.isEmpty()).toBe(true);
    });

    it('is false when the load failed', () => {
      const store = setup(() => throwError(() => new Error('boom')));
      store.load();

      expect(store.isEmpty()).toBe(false);
    });

    it('is false when the library has poems', () => {
      const store = setup(() => of(POEMS));
      store.load();

      expect(store.isEmpty()).toBe(false);
    });

    it('is false while a search or filter is active, even with no poems', () => {
      const store = setup(() => of([]));
      store.load();

      store.setQuery('mar');
      expect(store.isEmpty()).toBe(false);

      store.setQuery('');
      store.setStatus('archived');
      expect(store.isEmpty()).toBe(false);
    });

    it('turns true when the last poem is deleted', () => {
      const store = setup(() => of([POEMS[3]]), { remove: () => of(undefined) });
      store.load();
      store.remove('4');

      expect(store.isEmpty()).toBe(true);
    });
  });

  it('counts poems that are in review', () => {
    const store = setup(() => of(POEMS));
    store.load();

    expect(store.total()).toBe(4);
    expect(store.inReviewCount()).toBe(2);
  });

  it('filters by status and returns everything for "all"', () => {
    const store = setup(() => of(POEMS));
    store.load();

    store.setStatus('in_review');
    expect(store.visible().map((p) => p.id)).toEqual(['1', '3']);

    store.setStatus('all');
    expect(store.visible()).toHaveLength(4);
  });

  it('searches titles ignoring case and accents', () => {
    const store = setup(() => of(POEMS));
    store.load();

    store.setQuery('BUSQUE');
    expect(store.visible().map((p) => p.id)).toEqual(['1']);
  });

  it('combines status and search', () => {
    const store = setup(() => of(POEMS));
    store.load();

    store.setStatus('completed');
    store.setQuery('hilo');
    expect(store.visible()).toEqual([]);
    expect(store.isFiltering()).toBe(true);
  });

  it('reports a failure and can retry', () => {
    let fail = true;
    const store = setup(() => (fail ? throwError(() => new Error('boom')) : of(POEMS)));

    store.load();
    expect(store.error()).toBe(true);
    expect(store.loading()).toBe(false);

    fail = false;
    store.load();
    expect(store.error()).toBe(false);
    expect(store.poems()).toHaveLength(4);
  });

  describe('archiving, restoring and deleting', () => {
    it('archives a poem and says so', () => {
      const store = setup(() => of(POEMS), { setStatus: () => of('archived' as const) });
      store.load();

      store.archive('1');

      expect(store.poems().find((p) => p.id === '1')?.status).toBe('archived');
      expect(store.notice()).toBe('archived');
      expect(store.busyId()).toBeNull();
    });

    it('shows the status the server chose when restoring, not the one that was asked', () => {
      const store = setup(() => of(POEMS), { setStatus: () => of('completed' as const) });
      store.load();

      store.restore('4');

      expect(store.poems().find((p) => p.id === '4')?.status).toBe('completed');
      expect(store.notice()).toBe('restored');
    });

    it('removes a deleted poem from the library', () => {
      const store = setup(() => of(POEMS), { remove: () => of(undefined) });
      store.load();

      store.remove('4');

      expect(store.poems().map((p) => p.id)).toEqual(['1', '2', '3']);
      expect(store.notice()).toBe('deleted');
    });

    it('keeps the poem and reports the failure when the server refuses', () => {
      const store = setup(() => of(POEMS), { remove: () => throwError(() => new Error('boom')) });
      store.load();

      store.remove('4');

      expect(store.poems()).toHaveLength(4);
      expect(store.actionError()).toBe('delete');
      expect(store.notice()).toBeNull();
      expect(store.busyId()).toBeNull();
    });

    it('does nothing while another action is running, so nothing is sent twice', () => {
      const pending = new Subject<'archived'>();
      let calls = 0;
      const store = setup(() => of(POEMS), {
        setStatus: () => {
          calls++;
          return pending;
        },
      });
      store.load();

      store.archive('1');
      store.archive('2');

      expect(calls).toBe(1);
      expect(store.busyId()).toBe('1');
    });

    it('clears the previous message when a new action starts', () => {
      const store = setup(() => of(POEMS), {
        remove: () => of(undefined),
        setStatus: () => throwError(() => new Error('boom')),
      });
      store.load();
      store.remove('4');
      expect(store.notice()).toBe('deleted');

      store.archive('1');

      expect(store.notice()).toBeNull();
      expect(store.actionError()).toBe('archive');
    });
  });
});
