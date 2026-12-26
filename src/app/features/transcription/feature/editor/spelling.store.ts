import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';

import { detectLanguage } from '../../../../shared/spell-check/language-detector';
import { SpellLanguage } from '../../../../shared/spell-check/spell-checker';
import { SPELL_CHECKER } from '../../../../shared/spell-check/spell-checker.token';
import { normalizeWord, tokenize } from '../../../../shared/spell-check/tokenizer';
import { IgnoredWordsStore } from './ignored-words.store';

/** How long the author must pause before new words are checked. */
export const SPELLING_MS = 300;

/** What the spelling check looks at. */
export interface SpellingInput {
  readonly poemId: string;
  readonly title: string;
  readonly text: string;
  /** The language the author chose for the poem, if any. */
  readonly chosen: SpellLanguage | null;
  /** The interface language, used while there is nothing better. */
  readonly fallback: SpellLanguage;
}

function sameWords(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  return a.size === b.size && [...a].every((word) => b.has(word));
}

/** One retry: a worker that crashed is started again by the next question. */
function twice<T>(ask: () => Promise<T>): Promise<T> {
  return ask().catch(ask);
}

/**
 * State of the spelling check of one editor. It decides which words are wrong, never where they
 * are, and it never changes or saves the poem.
 */
@Injectable()
export class SpellingStore {
  private readonly checker = inject(SPELL_CHECKER);
  private readonly ignored = inject(IgnoredWordsStore);

  /** The language the poem is checked in. */
  readonly language = signal<SpellLanguage>('en');
  /** The wrong words of the title and the text, ignored ones included. */
  private readonly wrong = signal<ReadonlySet<string>>(new Set());
  /** The words to mark, as written. None while the ignored words are unknown. */
  readonly misspelled = computed<ReadonlySet<string>>(
    () => {
      if (!this.ignored.ready()) return new Set();
      const hidden = this.ignored.hidden();
      return new Set([...this.wrong()].filter((word) => !hidden.has(normalizeWord(word))));
    },
    { equal: sameWords },
  );
  /** True when the checker failed twice. The editor keeps working. */
  readonly unavailable = signal(false);

  /** Whether each word asked so far is wrong, by language. */
  private readonly verdicts: Record<SpellLanguage, Map<string, boolean>> = {
    es: new Map(),
    en: new Map(),
  };
  private words: readonly string[] = [];
  private poemId: string | null = null;
  private detected: SpellLanguage | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  review({ poemId, title, text, chosen, fallback }: SpellingInput): void {
    if (poemId !== this.poemId) {
      this.poemId = poemId;
      this.detected = null;
    }
    // Only a conclusive detection replaces the previous one, so the language does not flicker.
    this.detected = detectLanguage(`${title}\n${text}`) ?? this.detected;
    this.language.set(chosen ?? this.detected ?? fallback);
    this.words = [...new Set([...tokenize(title), ...tokenize(text)].map((token) => token.word))];
    this.publish();

    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.check(), SPELLING_MS);
  }

  /** Never fails: without an answer there are no suggestions, and `unavailable` says why. */
  suggest(word: string): Promise<readonly string[]> {
    const language = this.language();
    return twice(() => this.checker.suggest(language, word)).catch(() => {
      this.unavailable.set(true);
      return [];
    });
  }

  private async check(): Promise<void> {
    const language = this.language();
    const known = this.verdicts[language];
    const unknown = this.words.filter((word) => !known.has(word));
    if (unknown.length === 0) return;
    try {
      const wrong = await twice(() => this.checker.check(language, unknown));
      for (const word of unknown) known.set(word, wrong.has(word));
      this.unavailable.set(false);
      // The answer may be late: it is about words, so it is still right for the current ones.
      this.publish();
    } catch {
      this.unavailable.set(true);
    }
  }

  private publish(): void {
    const known = this.verdicts[this.language()];
    this.wrong.set(new Set(this.words.filter((word) => known.get(word))));
  }
}
