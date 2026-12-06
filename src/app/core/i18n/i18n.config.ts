/** Languages the UI is translated into. Adding one means a new entry here plus its translation files. */
export const SUPPORTED_LANGS = ['en', 'es'] as const;

export type AppLang = (typeof SUPPORTED_LANGS)[number];

export const DEFAULT_LANG: AppLang = 'en';

export const LANG_STORAGE_KEY = 'lyrfold.lang';

export function isAppLang(value: unknown): value is AppLang {
  return typeof value === 'string' && (SUPPORTED_LANGS as readonly string[]).includes(value);
}
