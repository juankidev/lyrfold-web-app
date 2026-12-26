import { describe, expect, it } from 'vitest';

import { voseoSupplement } from './voseo-supplement';

describe('voseoSupplement', () => {
  const forms = new Set(voseoSupplement());

  it.each(['podés', 'jugás', 'andás', 'desandás', 'solés', 'moblás'])(
    'adds the present form %s',
    (form) => {
      expect(forms.has(form)).toBe(true);
    },
  );

  it.each(['tengás', 'querás', 'digás', 'hagás', 'seás', 'vayás'])(
    'adds the present subjunctive %s',
    (form) => {
      expect(forms.has(form)).toBe(true);
    },
  );

  it.each(['abrazate', 'susurrame', 'escuchalo', 'volvela', 'escribinos', 'oíme', 'reíte'])(
    'adds the imperative with a pronoun %s',
    (form) => {
      expect(forms.has(form)).toBe(true);
    },
  );

  it.each(['abrázate', 'escuchálo', 'oime', 'seme', 'vete'])('does not add %s', (form) => {
    expect(forms.has(form)).toBe(false);
  });
});
