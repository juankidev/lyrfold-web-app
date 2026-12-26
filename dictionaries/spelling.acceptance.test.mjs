// The real Hunspell over the dictionaries the app ships, plus the app's own voseo supplement.
// Run with `node --test dictionaries/` (Node strips the TypeScript types of the supplement).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { loadModule } from '@farscrl/hunspell-wasm';

import { tuteoStems, tuteoSupplement } from '../src/app/shared/spell-check/tuteo-supplement.ts';
import { voseoSupplement } from '../src/app/shared/spell-check/voseo-supplement.ts';

const read = (path) => readFileSync(new URL(path, import.meta.url));
const words = (text) => text.trim().split(/\s+/);
const factory = await loadModule();

function speller(name, aff, dic) {
  return factory.create(
    factory.mountBuffer(read(aff), `${name}.aff`),
    factory.mountBuffer(read(dic), `${name}.dic`),
  );
}

const es = speller('es', './es/es.aff', './es/es.dic');
for (const word of [...voseoSupplement(), ...tuteoSupplement()]) es.addWord(word);
const en = speller(
  'en',
  '../node_modules/dictionary-en/index.aff',
  '../node_modules/dictionary-en/index.dic',
);

const CASES = [
  [es, 'voseo', true, 'tenés sabés podés querés sos jugás andás desandás solés Podés'],
  [es, 'voseo imperative', true, 'vení mirá andá contame sentate abrazate escuchalo abrazanos'],
  [es, 'tuteo', true, 'tienes sabes puedes quieres juegas andas ven abrázame escúchame'],
  [
    es,
    'tuteo with pronouns',
    true,
    'escúchalo escúchala olvídame recuérdame regálame despiértame nómbrame suéñame llórame píntame escúchamelo regálaselo Escúchame',
  ],
  [es, 'tuteo errors', false, 'escuchálo olvidáme recórdame despértame dórmeme olvídme regálamme'],
  [es, 'voseo subjunctive', true, 'tengás querás digás hagás seás vayás Tengás'],
  [es, 'poetic imperatives', true, 'susurrame desvélame estremécete incéndiame'],
  [
    es,
    'near misses',
    false,
    'tengáz querráz digáz hagáz seáz vayáz susurráme susurame desvelámé estremécette incendíame',
  ],
  [es, 'peninsular', true, 'tenéis sabéis podéis sois venid decís habéis'],
  [es, 'literary', true, 'corazón ausencia crepúsculo dámelo pingüino quizá solo sólo María'],
  [es, 'errors', false, 'tenéz sabez tienés corazon cancion arbol haver ausensia maria podés1'],
  [en, 'English', true, "the heart don't don’t autumn whisper"],
  [en, 'English errors', false, 'recieve teh wisper autum'],
];

for (const [dictionary, group, accepted, list] of CASES) {
  test(`${group}: ${accepted ? 'accepted' : 'rejected'}`, () => {
    assert.deepEqual(
      words(list).filter((word) => dictionary.spell(word) !== accepted),
      [],
    );
  });
}

test('a missing accent suggests the accented word', () => {
  assert.ok(es.suggest('corazon').includes('corazón'));
});

// A guard against typos in the list: each stem is a word the dictionary knows, once the accent
// added for the pronoun is taken away (or as it is, for "envía" or "ríe").
test('every tuteo stem comes from a dictionary word', () => {
  const plain = (word) =>
    word
      .normalize('NFD')
      .replace(/\u0301/g, '')
      .normalize('NFC');
  assert.deepEqual(
    tuteoStems().filter((stem) => !es.spell(stem) && !es.spell(plain(stem))),
    [],
  );
});
