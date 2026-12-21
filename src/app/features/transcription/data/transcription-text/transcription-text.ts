import { Line, Stanza, TextToken, UncertainSpan } from '../transcription.model';

/**
 * Turns the transcription text into stanzas of lines of tokens, flagging uncertain words.
 * A span that crosses a line break is ignored, so bad data can never corrupt the text.
 */
export function buildStanzas(content: string, spans: readonly UncertainSpan[]): Stanza[] {
  if (content === '') return [];

  const stanzas: Line[][] = [[]];
  let offset = 0;

  for (const text of content.split('\n')) {
    if (text === '') {
      if (stanzas[stanzas.length - 1].length > 0) stanzas.push([]);
    } else {
      stanzas[stanzas.length - 1].push(tokenize(text, offset, spans));
    }
    offset += text.length + 1;
  }

  return stanzas.filter((stanza) => stanza.length > 0);
}

function tokenize(text: string, lineStart: number, spans: readonly UncertainSpan[]): Line {
  const lineEnd = lineStart + text.length;
  const inLine = spans
    .map((span, index) => ({ span, index }))
    .filter(({ span }) => span.start >= lineStart && span.end <= lineEnd && span.end > span.start)
    .sort((a, b) => a.span.start - b.span.start);

  const tokens: TextToken[] = [];
  let cursor = lineStart;

  for (const { span, index } of inLine) {
    if (span.start < cursor) continue; // overlapping spans: keep the first
    if (span.start > cursor) {
      tokens.push({
        text: text.slice(cursor - lineStart, span.start - lineStart),
        spanIndex: null,
      });
    }
    tokens.push({
      text: text.slice(span.start - lineStart, span.end - lineStart),
      spanIndex: index,
    });
    cursor = span.end;
  }

  if (cursor < lineEnd) {
    tokens.push({ text: text.slice(cursor - lineStart), spanIndex: null });
  }
  return tokens;
}

/** Replaces one uncertain word with the chosen reading and shifts the spans that follow it. */
export function applyReading(
  content: string,
  spans: readonly UncertainSpan[],
  index: number,
  reading: string,
): { content: string; spans: UncertainSpan[] } {
  const target = spans[index];
  const delta = reading.length - (target.end - target.start);

  return {
    content: content.slice(0, target.start) + reading + content.slice(target.end),
    spans: spans
      .filter((_, i) => i !== index)
      .map((span) =>
        span.start >= target.end
          ? { ...span, start: span.start + delta, end: span.end + delta }
          : span,
      ),
  };
}

/** The user confirmed the written word: it stops being flagged and the text does not change. */
export function keepAsWritten(spans: readonly UncertainSpan[], index: number): UncertainSpan[] {
  return spans.filter((_, i) => i !== index);
}
