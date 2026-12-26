import { SpellLanguage } from './spell-checker';
import { tuteoSupplement } from './tuteo-supplement';
import { voseoSupplement } from './voseo-supplement';

/** The parts of the Hunspell WASM wrapper the engine uses. */
export interface Speller {
  spell(word: string): boolean;
  suggest(word: string): string[];
  addWord(word: string): void;
}

export interface SpellerFactory {
  mountBuffer(buffer: Uint8Array, fileName: string): string;
  create(affPath: string, dicPath: string): Speller;
}

export interface SpellEngineDependencies {
  loadModule(): Promise<SpellerFactory>;
  /** Reads a file of the dictionaries folder, such as `es/es.dic`. */
  readFile(path: string): Promise<Uint8Array>;
}

export interface SpellEngine {
  check(language: SpellLanguage, words: readonly string[]): Promise<string[]>;
  suggest(language: SpellLanguage, word: string): Promise<string[]>;
}

const DICTIONARIES: Readonly<Record<SpellLanguage, readonly [aff: string, dic: string]>> = {
  es: ['es/es.aff', 'es/es.dic'],
  en: ['en/index.aff', 'en/index.dic'],
};

/** Accepts the word as written, with a straight apostrophe, or without quoting apostrophes. */
function isCorrect(speller: Speller, word: string): boolean {
  const straight = word.replaceAll('’', "'");
  if (speller.spell(straight)) return true;
  const bare = straight.replace(/^'|'$/g, '');
  return bare !== straight && speller.spell(bare);
}

export function createSpellEngine({ loadModule, readFile }: SpellEngineDependencies): SpellEngine {
  let factory: Promise<SpellerFactory> | null = null;
  const spellers = new Map<SpellLanguage, Promise<Speller>>();

  async function create(language: SpellLanguage): Promise<Speller> {
    factory ??= loadModule().catch((error: unknown) => {
      factory = null;
      throw error;
    });
    const [aff, dic] = DICTIONARIES[language];
    const [hunspell, affBytes, dicBytes] = await Promise.all([
      factory,
      readFile(aff),
      readFile(dic),
    ]);
    const speller = hunspell.create(
      hunspell.mountBuffer(affBytes, `${language}.aff`),
      hunspell.mountBuffer(dicBytes, `${language}.dic`),
    );
    if (language === 'es') {
      for (const word of [...voseoSupplement(), ...tuteoSupplement()]) speller.addWord(word);
    }
    return speller;
  }

  function load(language: SpellLanguage): Promise<Speller> {
    let speller = spellers.get(language);
    if (!speller) {
      speller = create(language);
      spellers.set(language, speller);
      // A failure is not remembered, so the next request can try again.
      speller.catch(() => {
        spellers.delete(language);
      });
    }
    return speller;
  }

  return {
    async check(language, words) {
      const speller = await load(language);
      return words.filter((word) => !isCorrect(speller, word));
    },
    async suggest(language, word) {
      const speller = await load(language);
      const suggestions = speller.suggest(word.replaceAll('’', "'"));
      return word.includes('’')
        ? suggestions.map((suggestion) => suggestion.replaceAll("'", '’'))
        : suggestions;
    },
  };
}
