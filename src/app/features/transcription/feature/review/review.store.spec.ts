import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import {
  ManuscriptPagesClient,
  ReviewPoemClient,
  TranscriptionClient,
} from '../../data/review/review.clients';
import { ManuscriptPage, ReviewPoem, Transcription } from '../../data/transcription.model';
import { ReviewStore } from './review.store';

const CONTENT = 'Te busqué,\ny el silencio me nombró.\n\nSi vuelves, un cántaro.';

function spanOf(word: string, alternatives: string[]) {
  const start = CONTENT.indexOf(word);
  return { start, end: start + word.length, alternatives };
}

const TRANSCRIPTION: Transcription = {
  id: 't1',
  poemId: 'p1',
  versionNumber: 1,
  status: 'draft',
  source: 'ai',
  content: CONTENT,
  // Deliberately out of order: the store must sort them.
  uncertainSpans: [spanOf('cántaro', ['cántara']), spanOf('nombró', ['nombre', 'hombre'])],
  formatSpans: [{ start: 0, end: 2, type: 'italic' }],
  createdAt: '2026-12-03T09:02:00Z',
};
const POEM: ReviewPoem = { id: 'p1', title: 'Te busqué', status: 'in_review', language: null };
const PAGES: ManuscriptPage[] = [
  { id: 'a', pageNumber: 1, imageUrl: null, rotation: 0, crop: null },
  { id: 'b', pageNumber: 2, imageUrl: null, rotation: 0, crop: null },
];

interface Fakes {
  poem?: () => Observable<ReviewPoem>;
  pages?: () => Observable<ManuscriptPage[]>;
  latest?: () => Observable<Transcription | null>;
  save?: (id: string, patch: unknown) => Observable<Transcription>;
}

function setup(fakes: Fakes = {}) {
  const save = vi.fn(
    fakes.save ??
      ((id: string, patch: { content?: string; status?: 'reviewed' }) =>
        of({
          ...TRANSCRIPTION,
          id,
          content: patch.content ?? CONTENT,
          status: patch.status ?? 'draft',
        })),
  );
  TestBed.configureTestingModule({
    providers: [
      ReviewStore,
      { provide: ReviewPoemClient, useValue: { get: fakes.poem ?? (() => of(POEM)) } },
      { provide: ManuscriptPagesClient, useValue: { list: fakes.pages ?? (() => of(PAGES)) } },
      {
        provide: TranscriptionClient,
        useValue: { latest: fakes.latest ?? (() => of(TRANSCRIPTION)), save },
      },
    ],
  });
  const store = TestBed.inject(ReviewStore);
  store.load('p1');
  return { store, save };
}

describe('ReviewStore', () => {
  it('loads the poem, pages and transcription, and selects the first uncertain word', () => {
    const { store } = setup();

    expect(store.status()).toBe('ready');
    expect(store.poem()?.title).toBe('Te busqué');
    expect(store.activePage()?.id).toBe('a');
    expect(store.pendingCount()).toBe(2);
    expect(store.selectedWord()).toBe('nombró'); // sorted by position, not by input order
  });

  it('reports a poem that does not exist', () => {
    const { store } = setup({
      poem: () => throwError(() => new HttpErrorResponse({ status: 404 })),
    });

    expect(store.status()).toBe('notFound');
  });

  it('reports any other load failure so it can be retried', () => {
    const { store } = setup({
      pages: () => throwError(() => new HttpErrorResponse({ status: 500 })),
    });

    expect(store.status()).toBe('failed');
  });

  it('reports a poem that has no transcription yet', () => {
    const { store } = setup({ latest: () => of(null) });

    expect(store.status()).toBe('empty');
  });

  it('hands a poem without pages over to the editor', () => {
    const { store } = setup({
      pages: () => of([]),
      latest: () => of({ ...TRANSCRIPTION, source: 'manual', uncertainSpans: [] }),
    });

    expect(store.status()).toBe('typed');
  });

  it('hands a poem whose newest version is typed over to the editor, even if it has pages', () => {
    const { store } = setup({
      latest: () => of({ ...TRANSCRIPTION, source: 'manual', uncertainSpans: [] }),
    });

    expect(store.status()).toBe('typed');
  });

  it('hands a poem with neither pages nor versions over to the editor', () => {
    const { store } = setup({ pages: () => of([]), latest: () => of(null) });

    expect(store.status()).toBe('typed');
  });

  it('keeps reviewing a poem with pages and an AI or mixed version', () => {
    expect(setup().store.status()).toBe('ready');
    TestBed.resetTestingModule();
    expect(setup({ latest: () => of({ ...TRANSCRIPTION, source: 'mixed' }) }).store.status()).toBe(
      'ready',
    );
  });

  it('accepting a reading edits the text and moves to the next uncertain word', () => {
    const { store } = setup();

    store.accept('hombre');

    expect(store.content()).toContain('me hombre.');
    expect(store.pendingCount()).toBe(1);
    expect(store.selectedWord()).toBe('cántaro');
    expect(store.dirty()).toBe(true);
  });

  it('keeping a word as written resolves it without changing the text', () => {
    const { store } = setup();

    store.keep();

    expect(store.content()).toBe(CONTENT);
    expect(store.pendingCount()).toBe(1);
    expect(store.dirty()).toBe(false);
  });

  it('has nothing selected once every word is resolved', () => {
    const { store } = setup();

    store.keep();
    store.keep();

    expect(store.pendingCount()).toBe(0);
    expect(store.selectedWord()).toBeNull();
  });

  it('switches the visible manuscript page', () => {
    const { store } = setup();

    store.selectPage('b');

    expect(store.activePage()?.id).toBe('b');
  });

  it('saves only the text and clears the dirty flag', () => {
    const { store, save } = setup();
    store.accept('sombra');

    store.save();

    expect(save).toHaveBeenCalledWith('t1', { content: store.content() });
    // Leaving the formatting out keeps what the poem editor stored.
    expect(Object.keys(save.mock.calls[0][1] as object)).not.toContain('formatSpans');
    expect(store.saveState()).toBe('saved');
    expect(store.dirty()).toBe(false);
  });

  it('marks as reviewed by sending the text and the new status together', () => {
    const { store, save } = setup();
    store.accept('sombra');

    store.markReviewed();

    expect(save).toHaveBeenCalledWith('t1', { content: store.content(), status: 'reviewed' });
    expect(store.isReviewed()).toBe(true);
  });

  it('keeps the edits and reports an error when saving fails', () => {
    const { store } = setup({ save: () => throwError(() => new Error('boom')) });
    store.accept('sombra');

    store.save();

    expect(store.saveState()).toBe('error');
    expect(store.dirty()).toBe(true);
    expect(store.content()).toContain('sombra');
  });
});
