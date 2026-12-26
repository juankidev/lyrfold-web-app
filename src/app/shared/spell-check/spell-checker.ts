export type SpellLanguage = 'es' | 'en';

/** What the editors need from a spelling engine, so the engine can be swapped. */
export interface SpellChecker {
  /** The words, among the given ones, that are misspelled. They keep their original casing. */
  check(language: SpellLanguage, words: readonly string[]): Promise<ReadonlySet<string>>;
  suggest(language: SpellLanguage, word: string): Promise<readonly string[]>;
  dispose(): void;
}
