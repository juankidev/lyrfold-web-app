import { Extension } from '@tiptap/core';
import { closeHistory, isHistoryTransaction } from '@tiptap/pm/history';
import { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { EditorState, Plugin, PluginKey, Transaction } from '@tiptap/pm/state';
import { Decoration, DecorationSet, EditorView } from '@tiptap/pm/view';

import { tokenize } from './tokenizer';

/** A marked word and its place in the editor document. */
export interface Misspelling {
  readonly from: number;
  readonly to: number;
  readonly word: string;
}

interface SpellState {
  /** The words to mark, as written in the text. */
  readonly words: ReadonlySet<string>;
  /** Where the author is writing; the word there is not marked yet. */
  readonly typingAt: number | null;
  readonly decorations: DecorationSet;
}

type SpellMeta = Partial<Pick<SpellState, 'words' | 'typingAt'>>;

const key = new PluginKey<SpellState>('spelling');

function decorate(
  doc: ProseMirrorNode,
  words: ReadonlySet<string>,
  typingAt: number | null,
): DecorationSet {
  const decorations: Decoration[] = [];
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return true;
    // One character per leaf keeps the indices in step with the document positions.
    const text = node.textBetween(0, node.content.size, undefined, '\ufffc');
    for (const token of tokenize(text)) {
      const from = pos + 1 + token.from;
      const to = pos + 1 + token.to;
      if (!words.has(token.word)) continue;
      if (typingAt !== null && typingAt >= from && typingAt <= to) continue;
      decorations.push(
        Decoration.inline(from, to, { class: 'lyr-misspelled', 'aria-invalid': 'spelling' }),
      );
    }
    return false;
  });
  return DecorationSet.create(doc, decorations);
}

function nextTypingAt(tr: Transaction, state: EditorState, previous: number | null): number | null {
  const meta = tr.getMeta(key) as SpellMeta | undefined;
  if (meta && meta.typingAt !== undefined) return meta.typingAt;
  if (tr.docChanged) {
    // Text set by the parent, or brought back by undo and redo, is not being written.
    const written =
      !tr.getMeta('preventUpdate') && !isHistoryTransaction(tr) && state.selection.empty;
    return written ? state.selection.head : null;
  }
  return tr.selectionSet ? null : previous;
}

/**
 * Draws the spelling marks as decorations, so the document never changes because of them.
 * It is told which words are wrong, not where, so a late answer can not mark the wrong place.
 */
export function spellPlugin(): Plugin<SpellState> {
  let editorView: EditorView | null = null;

  return new Plugin<SpellState>({
    key,
    state: {
      init: () => ({ words: new Set(), typingAt: null, decorations: DecorationSet.empty }),
      apply(tr, value, _, state) {
        const meta = tr.getMeta(key) as SpellMeta | undefined;
        const words = meta?.words ?? value.words;
        const typingAt = nextTypingAt(tr, state, value.typingAt);
        // Redrawing in the middle of a composition breaks IME and mobile keyboards.
        if (editorView?.composing || tr.getMeta('composition') !== undefined) {
          return { words, typingAt, decorations: value.decorations.map(tr.mapping, tr.doc) };
        }
        const changed = tr.docChanged || meta !== undefined || typingAt !== value.typingAt;
        return {
          words,
          typingAt,
          decorations: changed ? decorate(state.doc, words, typingAt) : value.decorations,
        };
      },
    },
    view(view) {
      editorView = view;
      return {
        destroy: () => {
          editorView = null;
        },
      };
    },
    props: {
      decorations: (state) => key.getState(state)?.decorations,
      handleDOMEvents: {
        blur: (view) => {
          view.dispatch(view.state.tr.setMeta(key, { typingAt: null }));
          return false;
        },
        compositionend: (view) => {
          // After ProseMirror has closed the composition.
          setTimeout(() => {
            if (!view.isDestroyed) view.dispatch(view.state.tr.setMeta(key, {}));
          });
          return false;
        },
      },
    },
  });
}

/** The plugin as a TipTap extension. */
export const SpellMarks = Extension.create({
  name: 'spellMarks',
  addProseMirrorPlugins: () => [spellPlugin()],
});

/** Says which words of the text are wrong (ignored words already left out). */
export function setMisspelled(view: EditorView, words: ReadonlySet<string>): void {
  view.dispatch(view.state.tr.setMeta(key, { words }));
}

/** The marked words, in document order. */
export function misspellings(state: EditorState): Misspelling[] {
  const found = key.getState(state)?.decorations.find() ?? [];
  return found
    .map(({ from, to }) => ({ from, to, word: state.doc.textBetween(from, to) }))
    .sort((a, b) => a.from - b.from);
}

export function misspellingAt(state: EditorState, position: number): Misspelling | null {
  return misspellings(state).find(({ from, to }) => position >= from && position <= to) ?? null;
}

/**
 * Puts the suggestion the author chose in place of the word. Only the letters that differ change,
 * each keeping the format it had, and undo reverts just this. False when nothing was replaced.
 */
export function replaceMisspelling(
  view: EditorView,
  { from, to, word }: Misspelling,
  replacement: string,
): boolean {
  const { state } = view;
  if (!view.editable || to > state.doc.content.size) return false;
  if (state.doc.textBetween(from, to) !== word) return false;

  const before = [...word];
  const after = [...replacement];
  const shortest = Math.min(before.length, after.length);
  let head = 0;
  while (head < shortest && before[head] === after[head]) head++;
  let tail = 0;
  while (tail < shortest - head && before.at(-1 - tail) === after.at(-1 - tail)) tail++;

  const start = from + before.slice(0, head).join('').length;
  const end = to - before.slice(before.length - tail).join('').length;
  const removed = before.slice(head, before.length - tail);
  const added = after.slice(head, after.length - tail);

  // The format of each removed letter; an added letter takes the one before it.
  const marksAt = (position: number) => state.doc.nodeAt(position)?.marks ?? [];
  const formats = removed.map((_, i) => marksAt(start + removed.slice(0, i).join('').length));
  if (formats.length === 0) formats.push(marksAt(head > 0 ? start - 1 : start));
  const letters = added.map((letter, i) =>
    state.schema.text(letter, formats[Math.min(i, formats.length - 1)]),
  );

  const tr = closeHistory(state.tr).replaceWith(start, end, letters);
  view.dispatch(tr.setMeta(key, { typingAt: null }));
  // What the author writes next is a new step for undo.
  view.dispatch(closeHistory(view.state.tr));
  return true;
}
