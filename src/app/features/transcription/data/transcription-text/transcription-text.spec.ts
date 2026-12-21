import { describe, expect, it } from 'vitest';

import { UncertainSpan } from '../transcription.model';
import { applyReading, buildStanzas, keepAsWritten } from './transcription-text';

const CONTENT =
  'Te busqué entre los silencios,\ny el silencio me nombró.\n\nSi vuelves, que sea de noche';

function spanOf(word: string, alternatives: string[]): UncertainSpan {
  const start = CONTENT.indexOf(word);
  return { start, end: start + word.length, alternatives };
}

describe('buildStanzas', () => {
  it('groups lines into stanzas separated by blank lines', () => {
    const stanzas = buildStanzas(CONTENT, []);

    expect(stanzas).toHaveLength(2);
    expect(stanzas[0]).toHaveLength(2);
    expect(stanzas[1]).toHaveLength(1);
  });

  it('keeps every character: tokens of a line join back to the line', () => {
    const spans = [spanOf('nombró', ['nombre'])];
    const [first] = buildStanzas(CONTENT, spans);

    expect(first[1].map((t) => t.text).join('')).toBe('y el silencio me nombró.');
  });

  it('flags uncertain words with the index of their span', () => {
    const spans = [spanOf('silencios', ['silencio']), spanOf('nombró', ['nombre'])];
    const [first] = buildStanzas(CONTENT, spans);

    const uncertain = first.flat().filter((t) => t.spanIndex !== null);
    expect(uncertain.map((t) => [t.text, t.spanIndex])).toEqual([
      ['silencios', 0],
      ['nombró', 1],
    ]);
  });

  it('ignores a span that crosses a line break instead of breaking the text', () => {
    const start = CONTENT.indexOf('silencios,') + 4;
    const crossing: UncertainSpan = { start, end: start + 12, alternatives: ['x'] };

    const stanzas = buildStanzas(CONTENT, [crossing]);

    expect(
      stanzas
        .flat()
        .flat()
        .every((t) => t.spanIndex === null),
    ).toBe(true);
    expect(stanzas[0][0].map((t) => t.text).join('')).toBe('Te busqué entre los silencios,');
  });

  it('returns no stanzas for empty content', () => {
    expect(buildStanzas('', [])).toEqual([]);
  });
});

describe('applyReading', () => {
  it('replaces the word, drops its span and shifts the spans after it', () => {
    const spans = [spanOf('nombró', ['nombre']), spanOf('noche', ['noche'])];
    const result = applyReading(CONTENT, spans, 0, 'hombre');

    expect(result.content).toContain('y el silencio me hombre.');
    expect(result.spans).toHaveLength(1);
    const [rest] = result.spans;
    expect(result.content.slice(rest.start, rest.end)).toBe('noche');
  });

  it('does not move spans that come before the replaced word', () => {
    const spans = [spanOf('silencios', ['silencio']), spanOf('nombró', ['nombre'])];
    const result = applyReading(CONTENT, spans, 1, 'sombra');

    const [kept] = result.spans;
    expect(result.content.slice(kept.start, kept.end)).toBe('silencios');
    expect(kept.start).toBe(spans[0].start);
  });

  it('shifts correctly when the replacement is shorter', () => {
    const spans = [spanOf('silencios', ['paz']), spanOf('noche', ['noche'])];
    const result = applyReading(CONTENT, spans, 0, 'paz');

    const [rest] = result.spans;
    expect(result.content.slice(rest.start, rest.end)).toBe('noche');
  });
});

describe('keepAsWritten', () => {
  it('drops the span and leaves the text unchanged', () => {
    const spans = [spanOf('nombró', ['nombre']), spanOf('noche', ['noche'])];
    const result = keepAsWritten(spans, 0);

    expect(result).toEqual([spans[1]]);
  });
});
