import { describe, expect, it } from 'vitest';

import { isWord, normalizeWord, tokenize } from './tokenizer';

const words = (text: string): string[] => tokenize(text).map((token) => token.word);

describe('tokenize', () => {
  it('returns each word with its place in the text, in its original casing', () => {
    expect(tokenize('La María, sí.')).toEqual([
      { from: 0, to: 2, word: 'La' },
      { from: 3, to: 8, word: 'María' },
      { from: 10, to: 12, word: 'sí' },
    ]);
  });

  it('keeps accents, also when they are decomposed', () => {
    const decomposed = 'canción'.normalize('NFD');

    expect(tokenize(`${decomposed} ñandú`)).toEqual([
      { from: 0, to: 8, word: decomposed },
      { from: 9, to: 14, word: 'ñandú' },
    ]);
  });

  it('joins letters with single apostrophes and hyphens', () => {
    expect(words("o'er don’t ñandú-guazú mar--sol uno—dos")).toEqual([
      "o'er",
      'don’t',
      'ñandú-guazú',
      'mar',
      'sol',
      'uno',
      'dos',
    ]);
  });

  it('keeps an apostrophe that opens or closes a word, but not a pair of quotes', () => {
    expect(words("'tis pa’ 'casa' ‘alba’")).toEqual(["'tis", 'pa’', 'casa', 'alba’']);
    expect(tokenize("'casa'")).toEqual([{ from: 1, to: 5, word: 'casa' }]);
  });

  it('leaves out punctuation, dashes and anything with digits', () => {
    expect(words('-¿Quién? 3er 1st mar3 2024 … —no')).toEqual(['Quién', 'no']);
  });

  it('leaves out words longer than 100 characters, counted after composing', () => {
    expect(words(`${'a'.repeat(101)} sol`)).toEqual(['sol']);
    expect(words('á'.normalize('NFD').repeat(100))).toHaveLength(1);
  });

  it('gives only words that the API accepts', () => {
    const found = words("'tis o’er 'casa' pa' ñandú-guazú -mar- ''sol''");

    expect(found).toHaveLength(7);
    expect(found.map((word) => isWord(normalizeWord(word)))).toEqual(Array(7).fill(true));
  });
});

describe('normalizeWord', () => {
  it.each([
    ['Ausensia', 'ausensia'],
    ['  MARÍA  ', 'maría'],
    ['Canción'.normalize('NFD'), 'canción'],
    ['O’er', "o'er"],
    ['’tis', "'tis"],
    ['Ñandú-guazú', 'ñandú-guazú'],
  ])('normalizes %s like the API does', (word, expected) => {
    expect(normalizeWord(word)).toBe(expected);
  });

  it('keeps words that differ only in accents apart', () => {
    expect(normalizeWord('cancion')).not.toBe(normalizeWord('canción'));
  });
});

describe('isWord', () => {
  it.each(['', 'dos palabras', 'mar,', '123', 'mar3', "'", '-', 'mar--sol', "''mar"])(
    'rejects "%s"',
    (word) => {
      expect(isWord(word)).toBe(false);
    },
  );

  it('accepts up to 100 characters', () => {
    expect(isWord('a'.repeat(100))).toBe(true);
    expect(isWord('a'.repeat(101))).toBe(false);
  });
});
