/**
 * Conversion between a poem's plain text plus formatting spans and the editor document.
 *
 * The text (`content`) stays the source of truth. Formatting is a separate list of spans whose
 * offsets are JS string indices (UTF-16 code units) into that text. The editor sees one
 * paragraph per line, so the text is the paragraphs joined by `\n`. Everything here is pure and
 * knows nothing about the editor library: the document shape is plain JSON.
 */

export type FormatType = 'bold' | 'italic' | 'underline';

export interface FormatSpan {
  readonly start: number;
  readonly end: number;
  readonly type: FormatType;
}

/** Stable order for marks on a text node and for spans that start at the same place. */
const TYPES: readonly FormatType[] = ['bold', 'italic', 'underline'];

export interface TextNode {
  readonly type: 'text';
  readonly text: string;
  // Arrays are mutable so the editor library accepts the JSON as its own type.
  readonly marks?: { readonly type: FormatType }[];
}

export interface ParagraphNode {
  readonly type: 'paragraph';
  /** Absent for an empty line: the editor does not allow empty text nodes. */
  readonly content?: TextNode[];
}

export interface DocNode {
  readonly type: 'doc';
  readonly content: ParagraphNode[];
}

/** What `docToText` reads: loose on purpose, so the editor's own JSON fits without a cast. */
export interface DocInput {
  readonly type?: string;
  readonly content?: readonly {
    readonly type?: string;
    readonly content?: readonly {
      readonly type?: string;
      readonly text?: string;
      readonly marks?: readonly { readonly type: string }[];
    }[];
  }[];
}

export interface RichText {
  readonly content: string;
  readonly spans: readonly FormatSpan[];
}

interface MutableSpan {
  start: number;
  end: number;
  type: FormatType;
}

const typeOrder = (type: FormatType): number => TYPES.indexOf(type);

function isFormatType(value: string): value is FormatType {
  return (TYPES as readonly string[]).includes(value);
}

/** Text and spans to the editor document. Invalid spans are ignored; overflowing ones are clamped. */
export function textToDoc(content: string, spans: readonly FormatSpan[]): DocNode {
  const valid = spans
    .map((span) => ({
      ...span,
      start: Math.max(0, span.start),
      end: Math.min(content.length, span.end),
    }))
    .filter((span) => span.end > span.start && isFormatType(span.type));

  const paragraphs: ParagraphNode[] = [];
  let lineStart = 0;
  for (const line of content.split('\n')) {
    const lineEnd = lineStart + line.length;
    paragraphs.push(
      line.length === 0
        ? { type: 'paragraph' }
        : { type: 'paragraph', content: lineNodes(content, valid, lineStart, lineEnd) },
    );
    lineStart = lineEnd + 1; // skip the `\n`
  }
  return { type: 'doc', content: paragraphs };
}

function lineNodes(
  content: string,
  spans: readonly FormatSpan[],
  lineStart: number,
  lineEnd: number,
): TextNode[] {
  const cuts = new Set<number>([lineStart, lineEnd]);
  for (const span of spans) {
    if (span.start > lineStart && span.start < lineEnd) cuts.add(span.start);
    if (span.end > lineStart && span.end < lineEnd) cuts.add(span.end);
  }
  const points = [...cuts].sort((a, b) => a - b);
  const nodes: TextNode[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [from, to] = [points[i], points[i + 1]];
    const marks = TYPES.filter((type) =>
      spans.some((span) => span.type === type && span.start <= from && span.end >= to),
    );
    nodes.push({
      type: 'text',
      text: content.slice(from, to),
      ...(marks.length > 0 ? { marks: marks.map((type) => ({ type })) } : {}),
    });
  }
  return nodes;
}

/**
 * The editor document back to text and spans. Adjacent runs of one type are merged, and so are
 * runs separated only by line breaks (the break itself is covered), because a selection that
 * crosses lines marks the break too.
 */
export function docToText(doc: DocInput): RichText {
  let content = '';
  const runs: MutableSpan[] = [];
  const lastOfType = new Map<FormatType, MutableSpan>();

  (doc.content ?? []).forEach((paragraph, index) => {
    if (index > 0) content += '\n';
    for (const node of paragraph.content ?? []) {
      const text = node.text ?? '';
      if (text.length === 0) continue;
      const start = content.length;
      content += text;
      for (const mark of node.marks ?? []) {
        if (!isFormatType(mark.type)) continue;
        const last = lastOfType.get(mark.type);
        if (last && last.end === start) {
          last.end = start + text.length;
        } else {
          const run = { start, end: start + text.length, type: mark.type };
          runs.push(run);
          lastOfType.set(mark.type, run);
        }
      }
    }
  });

  return { content, spans: mergeRuns(content, runs) };
}

function mergeRuns(content: string, runs: readonly FormatSpan[]): FormatSpan[] {
  const merged: MutableSpan[] = [];
  const lastOfType = new Map<FormatType, MutableSpan>();
  for (const run of [...runs].sort((a, b) => a.start - b.start)) {
    const last = lastOfType.get(run.type);
    if (last && (run.start <= last.end || isOnlyBreaks(content.slice(last.end, run.start)))) {
      last.end = Math.max(last.end, run.end);
    } else {
      const span = { ...run };
      merged.push(span);
      lastOfType.set(run.type, span);
    }
  }
  return merged.sort(
    (a, b) => a.start - b.start || typeOrder(a.type) - typeOrder(b.type) || a.end - b.end,
  );
}

function isOnlyBreaks(gap: string): boolean {
  return gap.length > 0 && /^\n+$/.test(gap);
}

/** The spans as the editor would give them back: merged and ordered, like the API does. */
export function normalizeSpans(
  content: string,
  spans: readonly FormatSpan[],
): readonly FormatSpan[] {
  return docToText(textToDoc(content, spans)).spans;
}

export function sameSpans(a: readonly FormatSpan[], b: readonly FormatSpan[]): boolean {
  return (
    a.length === b.length &&
    a.every(
      (span, i) => span.start === b[i].start && span.end === b[i].end && span.type === b[i].type,
    )
  );
}

/**
 * The API counts offsets in Unicode code points (Python string indices); the editor uses JS
 * string indices (UTF-16 code units). They differ only for characters outside the BMP, such as
 * emoji. Only the data layer calls these two functions, at the boundary.
 */
export function toCodePointSpans(content: string, spans: readonly FormatSpan[]): FormatSpan[] {
  // before[i] = number of code points before UTF-16 index i.
  const before: number[] = new Array<number>(content.length + 1);
  let count = 0;
  for (let i = 0; i < content.length; i++) {
    before[i] = count;
    const code = content.charCodeAt(i);
    const isHigh = code >= 0xd800 && code <= 0xdbff && i + 1 < content.length;
    if (isHigh) before[++i] = count; // the low surrogate belongs to the same code point
    count++;
  }
  before[content.length] = count;
  const at = (index: number): number => before[Math.min(Math.max(index, 0), content.length)];
  return spans.map(({ start, end, type }) => ({ start: at(start), end: at(end), type }));
}

/**
 * Code point spans from the API to editor spans, plus the text with every line break turned into
 * a single `\n` (the API counts `\r\n` as two characters; the editor never has `\r`).
 */
export function fromCodePointSpans(content: string, spans: readonly FormatSpan[]): RichText {
  const offsets: number[] = []; // offsets[n] = index in the new text of the n-th code point
  let text = '';
  const chars = Array.from(content);
  for (let n = 0; n < chars.length; n++) {
    offsets.push(text.length);
    if (chars[n] === '\r') {
      if (chars[n + 1] !== '\n') text += '\n';
    } else {
      text += chars[n];
    }
  }
  offsets.push(text.length);
  const at = (n: number): number => offsets[Math.min(Math.max(n, 0), chars.length)];
  return {
    content: text,
    spans: spans
      .map(({ start, end, type }) => ({ start: at(start), end: at(end), type }))
      .filter((span) => span.end > span.start),
  };
}

/** Pasted text as paragraphs with no formatting. Every kind of line break starts a new paragraph. */
export function plainTextToParagraphs(text: string): ParagraphNode[] {
  return textToDoc(text.replace(/\r\n?/g, '\n'), []).content.map((paragraph) => ({ ...paragraph }));
}
