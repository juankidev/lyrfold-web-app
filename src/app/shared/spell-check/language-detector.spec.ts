import { describe, expect, it } from 'vitest';

import { detectLanguage } from './language-detector';

describe('detectLanguage', () => {
  it.each([
    'La luz de la tarde cae sobre los campos y el silencio',
    '¿Dónde estás? ¡Ven!',
    'El niño sueña con la montaña',
  ])('recognizes Spanish: %s', (text) => {
    expect(detectLanguage(text)).toBe('es');
  });

  it.each([
    'The light of the evening falls on the fields and the silence',
    'I was with you when it rained',
  ])('recognizes English: %s', (text) => {
    expect(detectLanguage(text)).toBe('en');
  });

  it.each([
    ['nothing', ''],
    ['a very short text', 'Luna'],
    ['one telling word', 'the sea'],
    ['words of no particular language', 'alba mar sol'],
    ['both languages alike', 'the sea and the sky, el mar y la luz'],
  ])('is not conclusive with %s', (_, text) => {
    expect(detectLanguage(text)).toBeNull();
  });

  it('ignores capitals and decomposed accents', () => {
    expect(detectLanguage('EL NIÑO Y LA NIÑA'.normalize('NFD'))).toBe('es');
  });
});
