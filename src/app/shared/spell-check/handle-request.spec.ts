import { describe, expect, it } from 'vitest';

import { createRequestHandler } from './handle-request';
import { SpellEngine } from './spell-engine';

const engine: SpellEngine = {
  check: async (language, words) => words.map((word) => `${language}:${word}`),
  suggest: async (_, word) => {
    if (word === 'broken') throw new Error('no dictionary');
    return [`${word}!`];
  },
};

const base = { dictionaries: 'https://lyrfold.test/dictionaries/', language: 'es' } as const;

describe('createRequestHandler', () => {
  it('creates one engine, for the dictionaries folder of the first request', async () => {
    const folders: string[] = [];
    const handle = createRequestHandler((folder) => {
      folders.push(folder);
      return engine;
    });

    const checked = await handle({ ...base, id: 1, type: 'check', words: ['kasa'] });
    const suggested = await handle({ ...base, id: 2, type: 'suggest', word: 'kasa' });

    expect(checked).toEqual({ id: 1, result: ['es:kasa'] });
    expect(suggested).toEqual({ id: 2, result: ['kasa!'] });
    expect(folders).toEqual(['https://lyrfold.test/dictionaries/']);
  });

  it('answers with the error instead of failing', async () => {
    const handle = createRequestHandler(() => engine);

    const response = await handle({ ...base, id: 3, type: 'suggest', word: 'broken' });

    expect(response).toEqual({ id: 3, error: 'Error: no dictionary' });
  });
});
