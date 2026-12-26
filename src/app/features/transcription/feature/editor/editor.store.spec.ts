import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { NEVER, Observable, of, Subject, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  ManuscriptPagesClient,
  ReviewPoemClient,
  TranscriptionClient,
} from '../../data/review/review.clients';
import {
  ManuscriptPage,
  ReviewPoem,
  Transcription,
  TranscriptionSave,
} from '../../data/transcription.model';
import { AUTOSAVE_MS, EditorStore } from './editor.store';

function version(n: number, patch: Partial<Transcription> = {}): Transcription {
  return {
    id: `t${n}`,
    poemId: 'p1',
    versionNumber: n,
    status: 'draft',
    source: 'manual',
    content: `text ${n}`,
    uncertainSpans: [],
    formatSpans: [],
    createdAt: '2026-12-03T09:02:00Z',
    ...patch,
  };
}

const POEM: ReviewPoem = {
  id: 'p1',
  title: 'Te busqué',
  status: 'in_review',
  language: null,
};
const PAGES: ManuscriptPage[] = [
  { id: 'a', pageNumber: 1, imageUrl: null, rotation: 0, crop: null },
];

interface Fakes {
  poem?: () => Observable<ReviewPoem>;
  update?: (
    id: string,
    patch: { title?: string; status?: string; language?: string },
  ) => Observable<ReviewPoem>;
  versions?: () => Observable<Transcription[]>;
  pages?: () => Observable<ManuscriptPage[]>;
  startManual?: (poemId: string) => Observable<Transcription>;
  save?: (id: string, patch: TranscriptionSave) => Observable<Transcription>;
  finalize?: (id: string) => Observable<Transcription>;
}

function setup(fakes: Fakes = {}) {
  const save = vi.fn(
    fakes.save ??
      ((id: string, patch: TranscriptionSave) =>
        of(version(3, { id, content: patch.content ?? '', formatSpans: patch.formatSpans ?? [] }))),
  );
  const update = vi.fn(
    fakes.update ?? ((id: string, patch: object) => of({ ...POEM, id, ...patch } as ReviewPoem)),
  );
  const finalize = vi.fn(
    fakes.finalize ?? ((id: string) => of(version(3, { id, status: 'final' }))),
  );
  const startManual = vi.fn(fakes.startManual ?? (() => of(version(1, { content: '' }))));
  TestBed.configureTestingModule({
    providers: [
      EditorStore,
      { provide: ReviewPoemClient, useValue: { get: fakes.poem ?? (() => of(POEM)), update } },
      { provide: ManuscriptPagesClient, useValue: { list: fakes.pages ?? (() => of(PAGES)) } },
      {
        provide: TranscriptionClient,
        useValue: {
          list: fakes.versions ?? (() => of([version(3), version(2), version(1)])),
          startManual,
          save,
          finalize,
        },
      },
    ],
  });
  const store = TestBed.inject(EditorStore);
  store.load('p1');
  return { store, save, finalize, update, startManual };
}

describe('EditorStore', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('loads the poem, its pages and every version, and edits the newest one', () => {
    const { store } = setup();

    expect(store.status()).toBe('ready');
    expect(store.poem()?.title).toBe('Te busqué');
    expect(store.pages()).toHaveLength(1);
    expect(store.versions().map((v) => v.id)).toEqual(['t3', 't2', 't1']);
    expect(store.current()?.id).toBe('t3');
    expect(store.content()).toBe('text 3');
    expect(store.dirty()).toBe(false);
  });

  it('starts a poem without any version by asking for the first one, then edits it', () => {
    const first = version(1, { source: 'manual', content: '' });
    const { store, startManual, save } = setup({
      versions: () => of([]),
      startManual: () => of(first),
    });

    expect(startManual).toHaveBeenCalledWith('p1');
    expect(store.status()).toBe('ready');
    expect(store.versions().map((v) => v.id)).toEqual(['t1']);
    expect(store.current()?.id).toBe('t1');
    expect(store.content()).toBe('');
    expect(store.dirty()).toBe(false);

    store.edit('A first line');
    vi.advanceTimersByTime(AUTOSAVE_MS);
    expect(save).toHaveBeenCalledWith('t1', { content: 'A first line', formatSpans: [] });
  });

  it('does not ask for a first version when the poem already has one', () => {
    const { startManual } = setup();

    expect(startManual).not.toHaveBeenCalled();
  });

  it('fails the load, so it can be retried, when the first version can not be created', () => {
    const { store } = setup({
      versions: () => of([]),
      startManual: () => throwError(() => new HttpErrorResponse({ status: 500 })),
    });

    expect(store.status()).toBe('failed');
  });

  it('reports a poem that does not exist when creating the first version says 404', () => {
    const { store } = setup({
      versions: () => of([]),
      startManual: () => throwError(() => new HttpErrorResponse({ status: 404 })),
    });

    expect(store.status()).toBe('notFound');
  });

  it('loads a poem without pages', () => {
    const { store } = setup({ pages: () => of([]) });

    expect(store.status()).toBe('ready');
    expect(store.pages()).toEqual([]);
  });

  it('reports a poem that does not exist, and a failed load', () => {
    expect(
      setup({
        poem: () => throwError(() => new HttpErrorResponse({ status: 404 })),
      }).store.status(),
    ).toBe('notFound');
    TestBed.resetTestingModule();
    expect(
      setup({
        poem: () => throwError(() => new HttpErrorResponse({ status: 500 })),
      }).store.status(),
    ).toBe('failed');
  });

  it('waits until the user stops typing, then saves once with the newest text', () => {
    const { store, save } = setup();

    store.edit('a');
    vi.advanceTimersByTime(AUTOSAVE_MS - 100);
    store.edit('ab');
    vi.advanceTimersByTime(AUTOSAVE_MS - 100);
    expect(save).not.toHaveBeenCalled();

    vi.advanceTimersByTime(100);

    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith('t3', { content: 'ab', formatSpans: [] });
    expect(store.saveState()).toBe('saved');
    expect(store.savedAt()).toBeInstanceOf(Date);
    expect(store.dirty()).toBe(false);
  });

  it('loads the formatting of the version and is not dirty because of it', () => {
    const { store } = setup({
      versions: () =>
        of([version(3, { content: 'abcd', formatSpans: [{ start: 1, end: 3, type: 'italic' }] })]),
    });

    expect(store.spans()).toEqual([{ start: 1, end: 3, type: 'italic' }]);
    expect(store.dirty()).toBe(false);
  });

  it('merges the spans it loads, so the first edit does not look like a formatting change', () => {
    const { store } = setup({
      versions: () =>
        of([
          version(3, {
            content: 'abcd',
            formatSpans: [
              { start: 0, end: 2, type: 'bold' },
              { start: 2, end: 4, type: 'bold' },
            ],
          }),
        ]),
    });

    expect(store.spans()).toEqual([{ start: 0, end: 4, type: 'bold' }]);
    store.edit('abcd', [{ start: 0, end: 4, type: 'bold' }]);
    expect(store.dirty()).toBe(false);
  });

  it('sends the spans with the text on every autosave', () => {
    const { store, save } = setup();

    store.edit('hola', [{ start: 0, end: 4, type: 'italic' }]);
    vi.advanceTimersByTime(AUTOSAVE_MS);

    expect(save).toHaveBeenCalledWith('t3', {
      content: 'hola',
      formatSpans: [{ start: 0, end: 4, type: 'italic' }],
    });
    expect(store.spans()).toEqual([{ start: 0, end: 4, type: 'italic' }]);
  });

  it('saves a change that only touches the formatting, and sends the text unchanged', () => {
    const { store, save } = setup();

    store.edit('text 3', [{ start: 0, end: 4, type: 'bold' }]);
    expect(store.dirty()).toBe(true);
    vi.advanceTimersByTime(AUTOSAVE_MS);

    expect(save).toHaveBeenCalledWith('t3', {
      content: 'text 3',
      formatSpans: [{ start: 0, end: 4, type: 'bold' }],
    });
    expect(store.dirty()).toBe(false);
  });

  it('can clear all the formatting, and says so with an empty list', () => {
    const { store, save } = setup({
      versions: () => of([version(3, { formatSpans: [{ start: 0, end: 4, type: 'bold' }] })]),
    });

    store.edit('text 3', []);
    vi.advanceTimersByTime(AUTOSAVE_MS);

    expect(save).toHaveBeenCalledWith('t3', { content: 'text 3', formatSpans: [] });
  });

  it('keeps the current formatting when only the text is given', () => {
    const { store } = setup({
      versions: () => of([version(3, { formatSpans: [{ start: 0, end: 4, type: 'bold' }] })]),
    });

    store.edit('text 3!');

    expect(store.spans()).toEqual([{ start: 0, end: 4, type: 'bold' }]);
  });

  it('does not save when the formatting went back to what is saved', () => {
    const { store, save } = setup();

    store.edit('text 3', [{ start: 0, end: 4, type: 'bold' }]);
    store.edit('text 3', []);
    vi.advanceTimersByTime(AUTOSAVE_MS);

    expect(save).not.toHaveBeenCalled();
  });

  it('does not save when the text went back to what is saved', () => {
    const { store, save } = setup();

    store.edit('changed');
    store.edit('text 3');
    vi.advanceTimersByTime(AUTOSAVE_MS);

    expect(save).not.toHaveBeenCalled();
  });

  it('follows the version the server answers with, so the next save goes to it', () => {
    let next = 4;
    const { store, save } = setup({
      save: (_id, patch) => of(version(next++, { content: patch.content ?? '' })), // every save creates a version
    });

    store.edit('one');
    vi.advanceTimersByTime(AUTOSAVE_MS);
    store.edit('two');
    vi.advanceTimersByTime(AUTOSAVE_MS);

    expect(save).toHaveBeenNthCalledWith(1, 't3', { content: 'one', formatSpans: [] });
    expect(save).toHaveBeenNthCalledWith(2, 't4', { content: 'two', formatSpans: [] });
    expect(store.versions().map((v) => v.id)).toEqual(['t5', 't4', 't3', 't2', 't1']);
    expect(store.current()?.id).toBe('t5');
  });

  it('keeps the text and reports the failure, then retries with the next edit', () => {
    let fail = true;
    const { store, save } = setup({
      save: (id, patch) =>
        fail
          ? throwError(() => new HttpErrorResponse({ status: 500 }))
          : of(version(3, { id, content: patch.content ?? '' })),
    });

    store.edit('draft');
    vi.advanceTimersByTime(AUTOSAVE_MS);
    expect(store.saveState()).toBe('error');
    expect(store.content()).toBe('draft');
    expect(store.dirty()).toBe(true);

    fail = false;
    store.edit('draft!');
    vi.advanceTimersByTime(AUTOSAVE_MS);

    expect(save).toHaveBeenCalledTimes(2);
    expect(store.saveState()).toBe('saved');
  });

  it('saves right away on request', () => {
    const { store, save } = setup();

    store.edit('now');
    store.saveNow();

    expect(save).toHaveBeenCalledWith('t3', { content: 'now', formatSpans: [] });
  });

  it('ignores edits before the poem is loaded', () => {
    const { store, save } = setup({ versions: () => NEVER });

    store.edit('too early');
    vi.advanceTimersByTime(AUTOSAVE_MS);

    expect(save).not.toHaveBeenCalled();
    expect(store.content()).toBe('');
  });

  it('saves what is pending before marking the text as final, and completes the poem', () => {
    const { store, save, finalize } = setup();

    store.edit('last words');
    store.finalize();

    expect(save).toHaveBeenCalledWith('t3', { content: 'last words', formatSpans: [] });
    expect(finalize).toHaveBeenCalledWith('t3');
    expect(store.isFinal()).toBe(true);
    expect(store.poem()?.status).toBe('completed');
    expect(store.finalizing()).toBe(false);
  });

  it('does not mark as final when the pending text could not be saved', () => {
    const { store, finalize } = setup({
      save: () => throwError(() => new HttpErrorResponse({ status: 500 })),
    });

    store.edit('unsaved');
    store.finalize();

    expect(finalize).not.toHaveBeenCalled();
    expect(store.isFinal()).toBe(false);
    expect(store.finalizeFailed()).toBe(true);
    expect(store.finalizing()).toBe(false);
  });

  it('reports a failed finalize and can try again', () => {
    let fail = true;
    const { store, finalize } = setup({
      finalize: (id) =>
        fail
          ? throwError(() => new HttpErrorResponse({ status: 500 }))
          : of(version(3, { id, status: 'final' })),
    });

    store.finalize();
    expect(store.finalizeFailed()).toBe(true);

    fail = false;
    store.finalize();

    expect(finalize).toHaveBeenCalledTimes(2);
    expect(store.finalizeFailed()).toBe(false);
    expect(store.isFinal()).toBe(true);
  });

  it('renames the poem and keeps what the server answers', () => {
    const { store, update } = setup();

    store.renameTitle('  Mar adentro ');

    expect(update).toHaveBeenCalledWith('p1', { title: 'Mar adentro' });
    expect(store.poem()?.title).toBe('Mar adentro');
  });

  it('allows an empty title, and does not call the server when nothing changed', () => {
    const { store, update } = setup();

    store.renameTitle('Te busqué');
    expect(update).not.toHaveBeenCalled();

    store.renameTitle('   ');
    expect(update).toHaveBeenCalledWith('p1', { title: '' });
  });

  it('changes the status of the poem', () => {
    const { store, update } = setup();

    store.setStatus('archived');
    store.setStatus('archived');

    expect(update).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith('p1', { status: 'archived' });
    expect(store.poem()?.status).toBe('archived');
  });

  it('keeps the saved title and says so when the change fails', () => {
    const { store } = setup({
      update: () => throwError(() => new HttpErrorResponse({ status: 500 })),
    });

    store.renameTitle('Nope');

    expect(store.poem()?.title).toBe('Te busqué');
    expect(store.poemProblem()).toBe(true);
  });

  it('saves the spelling language the author chose, without touching the text', () => {
    const { store, update, save } = setup();

    store.setLanguage('es');
    store.setLanguage('es');
    vi.advanceTimersByTime(AUTOSAVE_MS);

    expect(update).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith('p1', { language: 'es' });
    expect(store.poem()?.language).toBe('es');
    expect(save).not.toHaveBeenCalled();
  });

  it('changes only the language, so a late answer does not revert the title', () => {
    const answers = new Subject<ReviewPoem>();
    const { store } = setup({
      update: (_id, patch) => (patch.language ? answers : of({ ...POEM, title: patch.title! })),
    });

    store.setLanguage('en');
    expect(store.poem()?.language).toBe('en');
    store.renameTitle('Mar adentro'); // the server has not stored the language yet
    expect(store.poem()?.language).toBe('en');
    answers.next({ ...POEM, language: 'en' }); // ...and this answer still has the old title

    expect(store.poem()).toEqual({ ...POEM, title: 'Mar adentro', language: 'en' });
  });

  it('goes back to the previous language and says so when it could not be saved', () => {
    const { store } = setup({
      update: () => throwError(() => new HttpErrorResponse({ status: 500 })),
    });

    store.setLanguage('en');

    expect(store.poem()?.language).toBeNull();
    expect(store.poemProblem()).toBe(true);
  });

  it('does nothing when the text is already final', () => {
    const { store, finalize } = setup({ versions: () => of([version(3, { status: 'final' })]) });

    store.finalize();

    expect(finalize).not.toHaveBeenCalled();
  });

  it('also sends the formatting when the user leaves before the autosave', () => {
    const { save, store } = setup();

    store.edit('text 3', [{ start: 0, end: 4, type: 'underline' }]);
    TestBed.resetTestingModule();

    expect(save).toHaveBeenCalledWith('t3', {
      content: 'text 3',
      formatSpans: [{ start: 0, end: 4, type: 'underline' }],
    });
  });

  it('does not lose the last words when the user leaves before the autosave', () => {
    const { store, save } = setup();

    store.edit('almost lost');
    TestBed.resetTestingModule(); // destroys the store, like leaving the route

    expect(save).toHaveBeenCalledWith('t3', { content: 'almost lost', formatSpans: [] });
    expect(store.dirty()).toBe(true);
  });
});
