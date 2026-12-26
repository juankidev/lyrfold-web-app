/**
 * What a word is. It must match the API's rule (`is_word` and `normalize_word` in
 * `lyrfold-api/src/profile/utils.py`), or ignoring a flagged word would be refused.
 */

/** The API's limit, in characters, after normalizing. */
const MAX_WORD_LENGTH = 100;

const LETTERS = String.raw`\p{L}[\p{L}\p{M}]*`;
/** Letters joined by single apostrophes or hyphens. */
const CORE = String.raw`${LETTERS}(?:['’\-]${LETTERS})*`;
const WORD = new RegExp(String.raw`['’]?${CORE}['’]?`, 'gu');
const WHOLE_WORD = new RegExp(String.raw`^'?${CORE.replaceAll('’', '')}'?$`, 'u');
const DIGIT = /\p{N}/u;
const APOSTROPHE = /['’]/;

export interface Token {
  /** JS string indices into the text. */
  readonly from: number;
  readonly to: number;
  /** As written: the dictionary cares about capitals. */
  readonly word: string;
}

/** The one form an ignored word is stored and compared in. Accents stay. */
export function normalizeWord(word: string): string {
  return word.trim().normalize('NFC').toLowerCase().normalize('NFC').replaceAll('’', "'");
}

/** Whether the API accepts this, already normalized, word. */
export function isWord(word: string): boolean {
  return [...word].length <= MAX_WORD_LENGTH && WHOLE_WORD.test(word);
}

export function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  for (const match of text.matchAll(WORD)) {
    let word = match[0];
    let from = match.index;
    const end = from + word.length;
    // Text such as "3er" or "mar3" is not a word to check.
    if (DIGIT.test(text.charAt(from - 1)) || DIGIT.test(text.charAt(end))) continue;
    // Apostrophes on both sides are quotation marks; on one side they belong to the word.
    if (APOSTROPHE.test(word[0]) && APOSTROPHE.test(word[word.length - 1])) {
      word = word.slice(1, -1);
      from += 1;
    }
    if ([...normalizeWord(word)].length > MAX_WORD_LENGTH) continue;
    tokens.push({ from, to: from + word.length, word });
  }
  return tokens;
}
