import { SpellLanguage } from './spell-checker';

/** Messages between the page and the spelling worker. */
export type SpellRequest = {
  readonly id: number;
  /** Absolute URL of the dictionaries folder: the worker has no document to resolve it against. */
  readonly dictionaries: string;
  readonly language: SpellLanguage;
} & (
  | { readonly type: 'check'; readonly words: readonly string[] }
  | { readonly type: 'suggest'; readonly word: string }
);

export type SpellResponse =
  | { readonly id: number; readonly result: readonly string[] }
  | { readonly id: number; readonly error: string };
