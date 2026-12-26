import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SpellChecker, SpellLanguage } from '../../../../shared/spell-check/spell-checker';
import { SPELL_CHECKER } from '../../../../shared/spell-check/spell-checker.token';
import { IgnoredWordsStore } from './ignored-words.store';
import { SPELLING_MS, SpellingInput, SpellingStore } from './spelling.store';

const WRONG = new Set(['ausensia', 'corazon', 'teh']);

function input(patch: Partial<SpellingInput> = {}): SpellingInput {
  return { poemId: 'p1', title: '', text: '', chosen: 'es', fallback: 'en', ...patch };
}

function setup() {
  const check = vi.fn(
    async (_language: SpellLanguage, words: readonly string[]): Promise<ReadonlySet<string>> =>
      new Set(words.filter((word) => WRONG.has(word))),
  );
  const suggest = vi.fn(async (): Promise<readonly string[]> => ['corazón']);
  const checker: SpellChecker = { check, suggest, dispose: vi.fn() };
  const ignored = { ready: signal(true), hidden: signal<ReadonlySet<string>>(new Set()) };
  TestBed.configureTestingModule({
    providers: [
      SpellingStore,
      { provide: SPELL_CHECKER, useValue: checker },
      { provide: IgnoredWordsStore, useValue: ignored },
    ],
  });
  const store = TestBed.inject(SpellingStore);
  const run = async (patch: Partial<SpellingInput> = {}) => {
    store.review(input(patch));
    await vi.advanceTimersByTimeAsync(SPELLING_MS);
  };
  const flagged = () => [...store.misspelled()].sort();
  return { store, check, suggest, run, flagged, ignored };
}

describe('SpellingStore', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('checks the words of the title and the text once the author pauses', async () => {
    const { store, check, flagged } = setup();

    store.review(input({ text: 'mi corazon' }));
    await vi.advanceTimersByTimeAsync(SPELLING_MS - 1);
    store.review(input({ title: 'La ausensia', text: 'mi corazon late' }));
    await vi.advanceTimersByTimeAsync(SPELLING_MS - 1);
    expect(check).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);

    expect(check).toHaveBeenCalledTimes(1);
    expect(check).toHaveBeenCalledWith('es', ['La', 'ausensia', 'mi', 'corazon', 'late']);
    expect(flagged()).toEqual(['ausensia', 'corazon']);
  });

  it('asks only about words without a verdict, and drops marks for words that are gone', async () => {
    const { check, run, flagged } = setup();
    await run({ text: 'mi corazon' });

    await run({ text: 'mi corazón' });

    expect(check).toHaveBeenLastCalledWith('es', ['corazón']);
    expect(flagged()).toEqual([]);

    await run({ text: 'mi corazon' });
    expect(check).toHaveBeenCalledTimes(2);
    expect(flagged()).toEqual(['corazon']);
  });

  it('uses the chosen language over the detected one', async () => {
    const { store, check, run } = setup();

    await run({ text: 'the sea and the sky of my home', chosen: 'es' });

    expect(store.language()).toBe('es');
    expect(check).toHaveBeenLastCalledWith('es', expect.any(Array));
  });

  it('detects the language, and keeps it while the next text is not conclusive', async () => {
    const { store, run } = setup();

    await run({ text: 'the sea and the sky of my home', chosen: null, fallback: 'es' });
    expect(store.language()).toBe('en');

    await run({ text: 'sea', chosen: null, fallback: 'es' });
    expect(store.language()).toBe('en');
  });

  it('falls back to the interface language, also for the next poem', async () => {
    const { store, run } = setup();
    await run({ text: 'the sea and the sky of my home', chosen: null, fallback: 'es' });

    await run({ poemId: 'p2', text: 'Marea', chosen: null, fallback: 'es' });

    expect(store.language()).toBe('es');
  });

  it('removes the marks of the other language at once when the language changes', async () => {
    const { store, run, flagged } = setup();
    await run({ text: 'corazon' });

    store.review(input({ text: 'corazon', chosen: 'en' }));

    expect(store.language()).toBe('en');
    expect(flagged()).toEqual([]);
  });

  it('tries once more when the checker fails', async () => {
    const { store, check, run, flagged } = setup();
    check.mockRejectedValueOnce(new Error('worker'));

    await run({ text: 'corazon' });

    expect(check).toHaveBeenCalledTimes(2);
    expect(flagged()).toEqual(['corazon']);
    expect(store.unavailable()).toBe(false);
  });

  it('reports the checker as unavailable after two failures, and recovers later', async () => {
    const { store, check, run, flagged } = setup();
    check.mockRejectedValueOnce(new Error('load')).mockRejectedValueOnce(new Error('load'));

    await run({ text: 'corazon' });

    expect(check).toHaveBeenCalledTimes(2);
    expect(store.unavailable()).toBe(true);
    expect(flagged()).toEqual([]);

    await run({ text: 'corazon teh' });
    expect(store.unavailable()).toBe(false);
    expect(flagged()).toEqual(['corazon', 'teh']);
  });

  it('suggests in the language of the poem, retrying once', async () => {
    const { store, suggest, run } = setup();
    await run({ text: 'corazon' });
    suggest.mockRejectedValueOnce(new Error('worker'));

    await expect(store.suggest('corazon')).resolves.toEqual(['corazón']);
    expect(suggest).toHaveBeenLastCalledWith('es', 'corazon');
    expect(suggest).toHaveBeenCalledTimes(2);
  });

  it('offers no suggestions, and says so, when the checker can not answer', async () => {
    const { store, suggest } = setup();
    suggest.mockRejectedValue(new Error('worker'));

    await expect(store.suggest('corazon')).resolves.toEqual([]);
    expect(store.unavailable()).toBe(true);
  });

  it('does not mark the ignored words, whatever their casing, but does their variants', async () => {
    const { run, flagged, ignored } = setup();
    ignored.hidden.set(new Set(['corazon']));

    await run({ title: 'Corazon', text: 'corazon ausensia' });

    expect(flagged()).toEqual(['ausensia']);
  });

  it('marks a word again as soon as it stops being ignored', async () => {
    const { run, flagged, ignored } = setup();
    await run({ text: 'corazon' });

    ignored.hidden.set(new Set(['corazon']));
    expect(flagged()).toEqual([]);
    ignored.hidden.set(new Set());

    expect(flagged()).toEqual(['corazon']);
  });

  it('marks nothing until the ignored words are known', async () => {
    const { run, flagged, ignored } = setup();
    ignored.ready.set(false);

    await run({ text: 'corazon' });
    expect(flagged()).toEqual([]);
    ignored.ready.set(true);

    expect(flagged()).toEqual(['corazon']);
  });

  it('does not check after it is destroyed', async () => {
    const { store, check } = setup();
    store.review(input({ text: 'corazon' }));

    TestBed.resetTestingModule();
    await vi.advanceTimersByTimeAsync(SPELLING_MS);

    expect(check).not.toHaveBeenCalled();
  });
});
