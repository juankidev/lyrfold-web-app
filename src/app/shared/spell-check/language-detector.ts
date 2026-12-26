import { SpellLanguage } from './spell-checker';
import { tokenize } from './tokenizer';

/** Frequent words that belong to one of the two languages only. */
const FREQUENT: Readonly<Record<SpellLanguage, ReadonlySet<string>>> = {
  es: new Set(
    'el la los las de del que y en un una por con para al se su sus mi tu es como más pero yo lo'.split(
      ' ',
    ),
  ),
  en: new Set(
    'the and of to is it you that with for my your be are was on this but not have from i his her they when'.split(
      ' ',
    ),
  ),
};

/** Signs that only Spanish uses, so they count more than a frequent word. */
const SIGN_POINTS = 2;
const SPANISH_SIGNS = /[ñ¿¡]/g;

/** A language needs this many points, and this many times the other's, to be conclusive. */
const MIN_POINTS = 3;
const MARGIN = 2;

/** The language the text is written in, or null when there is not enough evidence to say. */
export function detectLanguage(text: string): SpellLanguage | null {
  const composed = text.normalize('NFC').toLowerCase();
  const words = tokenize(composed).map((token) => token.word);
  const count = (language: SpellLanguage) =>
    words.filter((word) => FREQUENT[language].has(word)).length;
  const es = count('es') + (composed.match(SPANISH_SIGNS)?.length ?? 0) * SIGN_POINTS;
  const en = count('en');

  if (es >= MIN_POINTS && es >= en * MARGIN) return 'es';
  if (en >= MIN_POINTS && en >= es * MARGIN) return 'en';
  return null;
}
