import { Editor } from '@tiptap/core';
import Bold from '@tiptap/extension-bold';
import Document from '@tiptap/extension-document';
import Italic from '@tiptap/extension-italic';
import Paragraph from '@tiptap/extension-paragraph';
import Text from '@tiptap/extension-text';
import { UndoRedo } from '@tiptap/extensions';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import {
  misspellingAt,
  misspellings,
  replaceMisspelling,
  setMisspelled,
  SpellMarks,
} from './spell-plugin';

describe('spelling marks', () => {
  let editor: Editor;
  const onUpdate = vi.fn();

  // JSDOM has no layout. ProseMirror asks for rectangles when it scrolls the cursor into view.
  beforeAll(() => {
    const empty = () => ({ x: 0, y: 0, top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 });
    Range.prototype.getBoundingClientRect = empty as () => DOMRect;
    Range.prototype.getClientRects = () =>
      ({ length: 0, item: () => null, [Symbol.iterator]: [][Symbol.iterator] }) as never;
    document.elementFromPoint = () => null;
  });

  afterEach(() => {
    editor.destroy();
    onUpdate.mockClear();
  });

  function create(content: string, flagged: string[] = []): Editor {
    const element = document.body.appendChild(document.createElement('div'));
    editor = new Editor({
      element,
      extensions: [Document, Paragraph, Text, Bold, Italic, UndoRedo, SpellMarks],
      content,
      parseOptions: { preserveWhitespace: 'full' },
      onUpdate,
    });
    setMisspelled(editor.view, new Set(flagged));
    return editor;
  }

  const marked = (): string[] => misspellings(editor.state).map(({ word }) => word);
  const drawn = (): string[] =>
    Array.from(editor.view.dom.querySelectorAll('.lyr-misspelled'), (el) => el.textContent ?? '');
  const atEnd = () => editor.commands.setTextSelection(editor.state.doc.content.size - 1);
  const type = (text: string) => editor.view.dispatch(editor.state.tr.insertText(text));

  describe('what gets marked', () => {
    it('marks each listed word wherever it is, as written', () => {
      create('<p>kasa azul, Kasa</p><p>la kasa</p>', ['kasa']);

      expect(marked()).toEqual(['kasa', 'kasa']);
      expect(drawn()).toEqual(['kasa', 'kasa']);
      expect(editor.view.dom.querySelector('.lyr-misspelled')?.getAttribute('aria-invalid')).toBe(
        'spelling',
      );
    });

    it('marks a word that has two formats', () => {
      create('<p>ka<em>sa</em></p>', ['kasa']);

      expect(marked()).toEqual(['kasa']);
      expect(drawn().join('')).toBe('kasa');
    });

    it('unmarks a word that is no longer listed', () => {
      create('<p>kasa sol</p>', ['kasa', 'sol']);

      setMisspelled(editor.view, new Set(['sol']));

      expect(drawn()).toEqual(['sol']);
    });

    it('changes neither the text nor the history, and reports no update', () => {
      create('<p>ka<em>sa</em></p>');
      const before = editor.getJSON();

      setMisspelled(editor.view, new Set(['kasa']));

      expect(editor.getJSON()).toEqual(before);
      expect(onUpdate).not.toHaveBeenCalled();
      expect(editor.can().undo()).toBe(false);
    });

    it('marks text the parent puts in the editor', () => {
      create('', ['kasa']);

      editor.commands.setContent('<p>una kasa</p>', { emitUpdate: false });

      expect(drawn()).toEqual(['kasa']);
    });

    it('finds the marked word at a position', () => {
      create('<p>una kasa</p>', ['kasa']);

      expect(misspellingAt(editor.state, 7)).toEqual({ from: 5, to: 9, word: 'kasa' });
      expect(misspellingAt(editor.state, 9)?.word).toBe('kasa');
      expect(misspellingAt(editor.state, 2)).toBeNull();
    });
  });

  describe('the word being written', () => {
    function writeKasa(): void {
      create('<p>una </p>', ['kasa', 'una']);
      atEnd();
      type('kasa');
    }

    it('is not marked while the cursor stays on it', () => {
      writeKasa();

      expect(drawn()).toEqual(['una']);
    });

    it('is marked once the author writes past it', () => {
      writeKasa();

      type(' ');

      expect(drawn()).toEqual(['una', 'kasa']);
    });

    it('is marked once the cursor is moved, even within the word', () => {
      writeKasa();

      editor.commands.setTextSelection(6);

      expect(drawn()).toEqual(['una', 'kasa']);
    });

    it('is marked when the editor loses focus', () => {
      writeKasa();

      editor.view.dom.dispatchEvent(new FocusEvent('blur'));

      expect(drawn()).toEqual(['una', 'kasa']);
    });
  });

  describe('while composing (IME, mobile keyboards)', () => {
    it('does not redraw until the composition ends', async () => {
      create('<p>kasa </p>', ['kasa']);
      atEnd();
      editor.view.dom.dispatchEvent(new CompositionEvent('compositionstart'));

      setMisspelled(editor.view, new Set(['kasa', 'sol']));
      type('sol ');

      expect(drawn()).toEqual(['kasa']);

      editor.view.dom.dispatchEvent(new CompositionEvent('compositionend'));

      await vi.waitFor(() => expect(drawn()).toEqual(['kasa', 'sol']));
    });
  });

  describe('replacing', () => {
    const first = () => misspellings(editor.state)[0];

    it('keeps the format of the word, and marks it no more', () => {
      create('<p><em>kasa</em> azul</p>', ['kasa']);

      expect(replaceMisspelling(editor.view, first(), 'casa')).toBe(true);

      expect(editor.getHTML()).toBe('<p><em>casa</em> azul</p>');
      expect(drawn()).toEqual([]);
      expect(onUpdate).toHaveBeenCalledTimes(1);
    });

    it('leaves the letters that do not change with their own format', () => {
      create('<p><strong>ar</strong><em>bol</em></p>', ['arbol']);

      replaceMisspelling(editor.view, first(), 'árbol');

      expect(editor.getHTML()).toBe('<p><strong>ár</strong><em>bol</em></p>');
    });

    it('adds a missing letter with the format of the one before', () => {
      create('<p><em>vamo</em> ya</p>', ['vamo']);

      replaceMisspelling(editor.view, first(), 'vamos');

      expect(editor.getHTML()).toBe('<p><em>vamos</em> ya</p>');
    });

    it('can be undone alone, restoring the word and its mark', () => {
      create('<p>una </p>', ['kasa']);
      atEnd();
      type('kasa ');
      replaceMisspelling(editor.view, first(), 'casa');
      type('azul');

      editor.commands.undo();
      expect(editor.getText()).toBe('una casa ');

      editor.commands.undo();
      expect(editor.getText()).toBe('una kasa ');
      expect(drawn()).toEqual(['kasa']);
    });

    it('does nothing when the word is no longer there', () => {
      create('<p>kasa</p>', ['kasa']);
      const stale = first();
      editor.commands.setContent('<p>otra</p>', { emitUpdate: false });

      expect(replaceMisspelling(editor.view, stale, 'casa')).toBe(false);
      expect(editor.getText()).toBe('otra');
    });

    it('does nothing in an editor that can not be edited', () => {
      create('<p>kasa</p>', ['kasa']);
      editor.setEditable(false);

      expect(replaceMisspelling(editor.view, first(), 'casa')).toBe(false);
      expect(editor.getText()).toBe('kasa');
    });
  });
});
