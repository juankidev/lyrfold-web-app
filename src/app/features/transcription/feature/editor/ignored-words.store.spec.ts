import { TestBed } from '@angular/core/testing';
import { Observable, Subject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { IgnoredWordsClient } from '../../data/ignored-words/ignored-words.client';
import { IgnoredWord } from '../../data/transcription.model';
import { IgnoredWordsStore, REQUEST_TIMEOUT_MS } from './ignored-words.store';

interface Call {
  readonly request: string;
  readonly answer: (value?: unknown) => Promise<void>;
  readonly fail: () => Promise<void>;
}

/** Lets the queue move on. */
const settle = () => vi.advanceTimersByTimeAsync(0);

/** Records the requests in the order they are sent, and answers them when the test says so. */
function setup() {
  const calls: Call[] = [];
  const send = <T>(request: string): Observable<T> =>
    new Observable<T>((subscriber) => {
      const subject = new Subject<T>();
      const subscription = subject.subscribe(subscriber);
      calls.push({
        request,
        answer: async (value) => {
          subject.next(value as T);
          subject.complete();
          await settle();
        },
        fail: async () => {
          subject.error(new Error(request));
          await settle();
        },
      });
      return subscription;
    });
  const client = {
    list: () => send<IgnoredWord[]>('GET'),
    add: (word: string) => send<IgnoredWord>(`POST ${word}`),
    remove: (id: string) => send<void>(`DELETE ${id}`),
  };
  TestBed.configureTestingModule({
    providers: [IgnoredWordsStore, { provide: IgnoredWordsClient, useValue: client }],
  });
  const store = TestBed.inject(IgnoredWordsStore);
  const sent = () => calls.map((call) => call.request);
  const last = () => calls[calls.length - 1];
  const listed = () => store.words().map((w) => w.word);
  const hidden = () => [...store.hidden()].sort();
  async function loaded(...words: string[]): Promise<void> {
    store.load();
    await settle();
    await last().answer(words.map((word) => ({ id: `id-${word}`, word })));
  }
  return { store, sent, last, listed, hidden, loaded };
}

describe('IgnoredWordsStore', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('is not ready until the stored words arrive', async () => {
    const { store, sent, last, listed } = setup();

    store.load();
    await settle();
    expect(store.ready()).toBe(false);
    expect(sent()).toEqual(['GET']);

    await last().answer([{ id: 'w1', word: 'lyrfold' }]);
    expect(store.ready()).toBe(true);
    expect(listed()).toEqual(['lyrfold']);
  });

  it('reports a failed load and is ready without words', async () => {
    const { store, last, listed, loaded } = setup();
    await loaded('lyrfold');

    store.load();
    await settle();
    expect(listed()).toEqual([]);
    await last().fail();

    expect(store.ready()).toBe(true);
    expect(store.problem()).toBe('load');
    expect(listed()).toEqual([]);
    expect([...store.hidden()]).toEqual([]);
  });

  it('hides a word at once, offers to undo, and lists it only when the server has it', async () => {
    const { store, sent, last, listed, hidden, loaded } = setup();
    await loaded();

    store.ignore('Brumario');
    await settle();

    expect(hidden()).toEqual(['brumario']);
    expect(store.lastIgnored()).toBe('brumario');
    expect(listed()).toEqual([]);
    expect(sent()).toEqual(['GET', 'POST brumario']);

    await last().answer({ id: 'w1', word: 'brumario' });
    expect(listed()).toEqual(['brumario']);
    expect(hidden()).toEqual(['brumario']);
  });

  it('marks the word again, and says so, when it can not be saved', async () => {
    const { store, last, listed, hidden, loaded } = setup();
    await loaded();
    store.ignore('brumario');
    await settle();

    await last().fail();

    expect(hidden()).toEqual([]);
    expect(listed()).toEqual([]);
    expect(store.lastIgnored()).toBeNull();
    expect(store.problem()).toBe('add');
  });

  it('gives up on a server that does not answer', async () => {
    const { store, hidden, loaded } = setup();
    await loaded();
    store.ignore('brumario');

    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS);

    expect(hidden()).toEqual([]);
    expect(store.problem()).toBe('add');
  });

  it('sends one request at a time, in the order the author acted', async () => {
    const { store, sent, last, listed, loaded } = setup();
    await loaded();

    store.ignore('uno');
    store.ignore('dos');
    await settle();
    expect(sent()).toEqual(['GET', 'POST uno']);

    await last().answer({ id: 'w1', word: 'uno' });
    expect(sent()).toEqual(['GET', 'POST uno', 'POST dos']);
    await last().answer({ id: 'w2', word: 'dos' });
    expect(listed()).toEqual(['uno', 'dos']);
    expect(store.lastIgnored()).toBe('dos');
  });

  it('loads after the words still on their way, so none is lost on coming back', async () => {
    const { store, sent, last, loaded } = setup();
    await loaded();
    store.ignore('uno');
    store.load();
    await settle();

    await last().answer({ id: 'w1', word: 'uno' });

    expect(sent()).toEqual(['GET', 'POST uno', 'GET']);
  });

  it('keeps going after a request fails', async () => {
    const { store, sent, last, loaded } = setup();
    await loaded();
    store.ignore('uno');
    store.ignore('dos');
    await settle();

    await last().fail();

    expect(sent()).toEqual(['GET', 'POST uno', 'POST dos']);
  });

  it('undoes a word that is still being saved: it is removed once it has an id', async () => {
    const { store, sent, last, listed, hidden, loaded } = setup();
    await loaded();
    store.ignore('brumario');
    await settle();

    store.restore('brumario');

    expect(hidden()).toEqual([]);
    expect(store.lastIgnored()).toBeNull();
    await last().answer({ id: 'w1', word: 'brumario' });
    expect(sent()).toEqual(['GET', 'POST brumario', 'DELETE w1']);
    expect(listed()).toEqual([]);
    expect(hidden()).toEqual([]);
    await last().answer();
    expect(listed()).toEqual([]);
  });

  it('has nothing to remove when undoing a word that was never saved', async () => {
    const { store, sent, last, hidden, loaded } = setup();
    await loaded();
    store.ignore('brumario');
    store.restore('brumario');
    await settle();

    await last().fail();

    expect(sent()).toEqual(['GET', 'POST brumario']);
    expect(hidden()).toEqual([]);
  });

  it('removes a word from the list, whatever its casing', async () => {
    const { store, sent, last, listed, hidden, loaded } = setup();
    await loaded('brumario', 'lyrfold');

    store.restore('Lyrfold');
    await settle();

    expect(listed()).toEqual(['brumario']);
    expect(hidden()).toEqual(['brumario']);
    expect(sent()).toEqual(['GET', 'DELETE id-lyrfold']);
    await last().answer();
    expect(listed()).toEqual(['brumario']);
  });

  it('keeps ignoring a word it could not remove, and says so', async () => {
    const { store, last, listed, hidden, loaded } = setup();
    await loaded('lyrfold');
    store.restore('lyrfold');
    await settle();

    await last().fail();

    expect(listed()).toEqual(['lyrfold']);
    expect(hidden()).toEqual(['lyrfold']);
    expect(store.problem()).toBe('remove');
  });

  it('forgets the last problem when the author acts again', async () => {
    const { store, last, loaded } = setup();
    await loaded();
    store.ignore('uno');
    await settle();
    await last().fail();

    store.ignore('dos');

    expect(store.problem()).toBeNull();
  });
});
