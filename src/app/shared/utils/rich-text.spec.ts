import { describe, expect, it } from 'vitest';

import {
  docToText,
  FormatSpan,
  fromCodePointSpans,
  normalizeSpans,
  plainTextToParagraphs,
  sameSpans,
  textToDoc,
  toCodePointSpans,
} from './rich-text';

const text = (value: string, ...marks: string[]) => ({
  type: 'text',
  text: value,
  ...(marks.length > 0 ? { marks: marks.map((type) => ({ type })) } : {}),
});
const paragraph = (...nodes: object[]) => ({
  type: 'paragraph',
  ...(nodes.length > 0 ? { content: nodes } : {}),
});

function roundTrip(content: string, spans: FormatSpan[]) {
  return docToText(textToDoc(content, spans));
}

describe('textToDoc', () => {
  it('makes one paragraph per line, and an empty paragraph for a blank line', () => {
    expect(textToDoc('one\n\ntwo', [])).toEqual({
      type: 'doc',
      content: [paragraph(text('one')), paragraph(), paragraph(text('two'))],
    });
  });

  it('makes a single empty paragraph for empty text', () => {
    expect(textToDoc('', [])).toEqual({ type: 'doc', content: [paragraph()] });
  });

  it('applies a span as a mark on the right part of a line', () => {
    expect(textToDoc('Hello world', [{ start: 6, end: 11, type: 'italic' }])).toEqual({
      type: 'doc',
      content: [paragraph(text('Hello '), text('world', 'italic'))],
    });
  });

  it('puts every mark on text covered by overlapping spans', () => {
    const doc = textToDoc('abcdef', [
      { start: 0, end: 4, type: 'italic' },
      { start: 2, end: 6, type: 'underline' },
    ]);

    expect(doc.content[0].content).toEqual([
      text('ab', 'italic'),
      text('cd', 'italic', 'underline'),
      text('ef', 'underline'),
    ]);
  });

  it('splits a span that crosses a line break across both paragraphs', () => {
    const doc = textToDoc('ab\ncd', [{ start: 1, end: 4, type: 'bold' }]);

    expect(doc.content).toEqual([
      paragraph(text('a'), text('b', 'bold')),
      paragraph(text('c', 'bold'), text('d')),
    ]);
  });

  it('keeps leading, repeated and trailing spaces', () => {
    const doc = textToDoc('    indented  twice \n', []);

    expect(doc.content).toEqual([paragraph(text('    indented  twice ')), paragraph()]);
  });

  it('ignores spans that are empty, reversed or outside the text, and clamps the ones that overflow', () => {
    const doc = textToDoc('abc', [
      { start: 1, end: 1, type: 'bold' },
      { start: 2, end: 1, type: 'bold' },
      { start: 5, end: 9, type: 'bold' },
      { start: -3, end: 1, type: 'italic' },
      { start: 2, end: 99, type: 'underline' },
    ]);

    expect(doc.content[0].content).toEqual([
      text('a', 'italic'),
      text('b'),
      text('c', 'underline'),
    ]);
  });
});

describe('docToText', () => {
  it('joins the paragraphs with a line break and reads the marks back as spans', () => {
    const result = docToText({
      type: 'doc',
      content: [
        paragraph(text('one ', 'bold'), text('two')),
        paragraph(),
        paragraph(text('three', 'italic')),
      ],
    });

    expect(result.content).toBe('one two\n\nthree');
    expect(result.spans).toEqual([
      { start: 0, end: 4, type: 'bold' },
      { start: 9, end: 14, type: 'italic' },
    ]);
  });

  it('merges adjacent runs of the same type, even when the editor split the text node', () => {
    const result = docToText({
      type: 'doc',
      content: [
        paragraph(text('ab', 'italic'), text('cd', 'italic', 'bold'), text('ef', 'italic')),
      ],
    });

    expect(result.spans).toEqual([
      { start: 0, end: 6, type: 'italic' },
      { start: 2, end: 4, type: 'bold' },
    ]);
  });

  it('gives empty text and no spans for an empty document', () => {
    expect(docToText({ type: 'doc', content: [paragraph()] })).toEqual({ content: '', spans: [] });
    expect(docToText({ type: 'doc' })).toEqual({ content: '', spans: [] });
  });

  it('keeps a mark across a line break when both sides of it are marked', () => {
    const result = docToText({
      type: 'doc',
      content: [paragraph(text('ab', 'bold')), paragraph(text('cd', 'bold'))],
    });

    expect(result.spans).toEqual([{ start: 0, end: 5, type: 'bold' }]);
  });

  it('does not bridge a line break when one side is not marked', () => {
    const result = docToText({
      type: 'doc',
      content: [paragraph(text('ab', 'bold')), paragraph(text('cd'))],
    });

    expect(result.spans).toEqual([{ start: 0, end: 2, type: 'bold' }]);
  });

  it('bridges blank lines too, so a whole marked stanza is one span', () => {
    const result = docToText({
      type: 'doc',
      content: [paragraph(text('ab', 'italic')), paragraph(), paragraph(text('cd', 'italic'))],
    });

    expect(result.spans).toEqual([{ start: 0, end: 6, type: 'italic' }]);
  });

  it('keeps separate spans of the same type apart when unmarked text sits between them', () => {
    const result = docToText({
      type: 'doc',
      content: [paragraph(text('a', 'bold'), text('-'), text('b', 'bold'))],
    });

    expect(result.spans).toEqual([
      { start: 0, end: 1, type: 'bold' },
      { start: 2, end: 3, type: 'bold' },
    ]);
  });

  it('ignores marks it does not know', () => {
    const result = docToText({
      type: 'doc',
      content: [paragraph({ type: 'text', text: 'ab', marks: [{ type: 'link' }] })],
    });

    expect(result.spans).toEqual([]);
  });
});

describe('round trip', () => {
  const cases: [string, string, FormatSpan[]][] = [
    ['empty text', '', []],
    ['plain text', 'Te busqué\nentre los silencios', []],
    ['one span', 'Hello world', [{ start: 6, end: 11, type: 'italic' }]],
    [
      'overlapping italic and underline',
      'abcdef',
      [
        { start: 0, end: 4, type: 'italic' },
        { start: 2, end: 6, type: 'underline' },
      ],
    ],
    ['a span across a line break', 'ab\ncd', [{ start: 1, end: 4, type: 'bold' }]],
    ['a span across a stanza break', 'ab\n\ncd', [{ start: 0, end: 6, type: 'italic' }]],
    [
      'indentation and repeated spaces',
      '    one  two \n\t  three  ',
      [{ start: 4, end: 7, type: 'bold' }],
    ],
    ['leading and trailing blank lines', '\n\nabc\n\n', [{ start: 2, end: 5, type: 'underline' }]],
    ['a marked space between words', 'a b c', [{ start: 1, end: 4, type: 'italic' }]],
  ];

  it.each(cases)('keeps %s exactly', (_name, content, spans) => {
    expect(roundTrip(content, spans)).toEqual({ content, spans });
  });

  it('counts emoji and other astral characters as two UTF-16 units', () => {
    const content = 'a😀b\n𝄞c';
    const spans: FormatSpan[] = [
      { start: 1, end: 3, type: 'bold' }, // the emoji
      { start: 5, end: 7, type: 'italic' }, // the clef
    ];

    expect(content.slice(1, 3)).toBe('😀');
    expect(roundTrip(content, spans)).toEqual({ content, spans });
  });

  it('orders spans by start, then by type, so the result is stable', () => {
    const spans: FormatSpan[] = [
      { start: 2, end: 4, type: 'underline' },
      { start: 0, end: 4, type: 'italic' },
      { start: 0, end: 2, type: 'bold' },
    ];

    expect(roundTrip('abcd', spans).spans).toEqual([
      { start: 0, end: 2, type: 'bold' },
      { start: 0, end: 4, type: 'italic' },
      { start: 2, end: 4, type: 'underline' },
    ]);
  });
});

describe('normalizeSpans and sameSpans', () => {
  it('merges overlapping and adjacent spans of the same type, like the API does', () => {
    expect(
      normalizeSpans('abcdefgh', [
        { start: 0, end: 3, type: 'bold' },
        { start: 3, end: 5, type: 'bold' },
        { start: 4, end: 8, type: 'bold' },
      ]),
    ).toEqual([{ start: 0, end: 8, type: 'bold' }]);
  });

  it('compares two lists of spans by value', () => {
    const a: FormatSpan[] = [{ start: 0, end: 2, type: 'bold' }];

    expect(sameSpans(a, [{ start: 0, end: 2, type: 'bold' }])).toBe(true);
    expect(sameSpans(a, [{ start: 0, end: 3, type: 'bold' }])).toBe(false);
    expect(sameSpans(a, [])).toBe(false);
  });
});

describe('code point offsets (the API counts Unicode code points)', () => {
  it('counts an emoji as one code point on the way out', () => {
    // '😀 hola': the emoji is 2 UTF-16 units, so 'hola' is 3..7 in UTF-16 and 2..6 in code points.
    expect(toCodePointSpans('😀 hola', [{ start: 3, end: 7, type: 'bold' }])).toEqual([
      { start: 2, end: 6, type: 'bold' },
    ]);
  });

  it('counts an emoji as two UTF-16 units on the way in', () => {
    expect(fromCodePointSpans('😀 hola', [{ start: 2, end: 6, type: 'bold' }]).spans).toEqual([
      { start: 3, end: 7, type: 'bold' },
    ]);
  });

  it('covers a span that includes the emoji itself', () => {
    expect(toCodePointSpans('a😀b', [{ start: 1, end: 3, type: 'italic' }])).toEqual([
      { start: 1, end: 2, type: 'italic' },
    ]);
    expect(fromCodePointSpans('a😀b', [{ start: 1, end: 2, type: 'italic' }]).spans).toEqual([
      { start: 1, end: 3, type: 'italic' },
    ]);
  });

  it('does not change anything for text without astral characters', () => {
    const spans: FormatSpan[] = [{ start: 1, end: 3, type: 'bold' }];

    expect(toCodePointSpans('abcd', spans)).toEqual(spans);
    expect(fromCodePointSpans('abcd', spans)).toEqual({ content: 'abcd', spans });
  });

  it('clamps offsets past the end of the text and drops the spans left empty', () => {
    expect(
      fromCodePointSpans('ab', [
        { start: 1, end: 9, type: 'bold' },
        { start: 5, end: 8, type: 'bold' },
      ]).spans,
    ).toEqual([{ start: 1, end: 2, type: 'bold' }]);
  });

  it('turns line breaks into a single \\n and moves the spans with them', () => {
    // 'ab\r\ncd': the API counts 6 characters; the editor works with 5.
    const result = fromCodePointSpans('ab\r\ncd\rx', [{ start: 4, end: 6, type: 'bold' }]);

    expect(result.content).toBe('ab\ncd\nx');
    expect(result.spans).toEqual([{ start: 3, end: 5, type: 'bold' }]);
  });
});

describe('plainTextToParagraphs', () => {
  it('turns pasted text into paragraphs without any mark, keeping every kind of line break', () => {
    expect(plainTextToParagraphs('one\r\ntwo\rthree\n\nfour')).toEqual([
      paragraph(text('one')),
      paragraph(text('two')),
      paragraph(text('three')),
      paragraph(),
      paragraph(text('four')),
    ]);
  });
});
