import { beforeEach, describe, expect, it } from 'vitest';

import { createSpellEngine, SpellEngine } from './spell-engine';

/** A fake Hunspell: a dictionary file is just its accepted words, one per line. */
class FakeSpeller {
  readonly asked: string[] = [];

  constructor(private readonly words: Set<string>) {}

  spell(word: string): boolean {
    this.asked.push(word);
    return this.words.has(word);
  }

  suggest(word: string): string[] {
    return word === "don't" || word === 'dont' ? ["don't"] : ['casa'];
  }

  addWord(word: string): void {
    this.words.add(word);
  }
}

describe('SpellEngine', () => {
  let files: Record<string, string>;
  let read: string[];
  let spellers: FakeSpeller[];
  let engine: SpellEngine;

  beforeEach(() => {
    files = {
      'es/es.aff': '',
      'es/es.dic': 'casa\nMaría\ntenés',
      'en/index.aff': '',
      'en/index.dic': "house\ndon't",
    };
    read = [];
    spellers = [];
    engine = createSpellEngine({
      loadModule: async () => {
        const mounted = new Map<string, string>();
        return {
          mountBuffer: (buffer: Uint8Array, name: string) => {
            mounted.set(name, new TextDecoder().decode(buffer));
            return name;
          },
          create: (_aff: string, dic: string) => {
            const speller = new FakeSpeller(new Set(mounted.get(dic)!.split('\n')));
            spellers.push(speller);
            return speller;
          },
        };
      },
      readFile: async (path: string) => {
        read.push(path);
        if (!(path in files)) throw new Error('404');
        return new TextEncoder().encode(files[path]);
      },
    });
  });

  it('returns the misspelled words, keeping their casing', async () => {
    expect(await engine.check('es', ['casa', 'kasa', 'María', 'maría'])).toEqual(['kasa', 'maría']);
  });

  it('accepts the voseo forms the Spanish dictionary lacks', async () => {
    expect(await engine.check('es', ['podés', 'abrazate'])).toEqual([]);
  });

  it('does not add the Spanish supplement to English', async () => {
    expect(await engine.check('en', ['house', 'podés'])).toEqual(['podés']);
  });

  it('reads each dictionary once, and only the one asked for', async () => {
    await Promise.all([engine.check('es', ['casa']), engine.check('es', ['kasa'])]);
    await engine.suggest('es', 'kasa');

    expect(read).toEqual(['es/es.aff', 'es/es.dic']);
  });

  it('tries again after a dictionary could not be read', async () => {
    delete files['es/es.dic'];
    await expect(engine.check('es', ['casa'])).rejects.toThrow('404');

    files['es/es.dic'] = 'casa';

    expect(await engine.check('es', ['casa', 'kasa'])).toEqual(['kasa']);
  });

  it('reads a typographic apostrophe as a straight one', async () => {
    expect(await engine.check('en', ['don’t'])).toEqual([]);
  });

  it('accepts a known word with an apostrophe that only quotes it', async () => {
    expect(await engine.check('es', ["casa'", "'casa", "kasa'"])).toEqual(["kasa'"]);
  });

  it('suggests, with the apostrophe the author uses', async () => {
    expect(await engine.suggest('es', 'kasa')).toEqual(['casa']);
    expect(await engine.suggest('en', 'don’t')).toEqual(['don’t']);
    expect(await engine.suggest('en', 'dont')).toEqual(["don't"]);
  });
});
