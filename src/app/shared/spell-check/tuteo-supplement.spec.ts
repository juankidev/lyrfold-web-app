import { describe, expect, it } from 'vitest';

import { tuteoSupplement } from './tuteo-supplement';

describe('tuteoSupplement', () => {
  const forms = new Set(tuteoSupplement());

  it.each(['escúchalo', 'olvídame', 'regálame', 'recuérdame', 'suéñame', 'léeme', 'envíame'])(
    'adds the imperative with one pronoun %s',
    (form) => {
      expect(forms.has(form)).toBe(true);
    },
  );

  it.each(['desvélame', 'estremécete', 'incéndiame', 'susúrrame'])(
    'adds the poetic imperative %s',
    (form) => {
      expect(forms.has(form)).toBe(true);
    },
  );

  it.each(['escúchamelo', 'regálanosla', 'cómpratelo', 'cuéntaselos'])(
    'adds the imperative with two pronouns %s',
    (form) => {
      expect(forms.has(form)).toBe(true);
    },
  );

  it.each(['escucha', 'escúcha', 'escuchálo', 'recórdame', 'despértame', 'escúchaselome'])(
    'does not add %s',
    (form) => {
      expect(forms.has(form)).toBe(false);
    },
  );
});
