import { Editor, Extension } from '@tiptap/core';
import { Plugin, TextSelection } from '@tiptap/pm/state';
import { EditorView } from '@tiptap/pm/view';

import { Misspelling, misspellingAt, misspellings, replaceMisspelling } from './spell-plugin';

export type { Misspelling } from './spell-plugin';

/** The author asked about a marked word. */
export interface SpellingRequest {
  readonly misspelling: Misspelling;
  /** Where the word is, relative to the window. */
  readonly anchor: { readonly left: number; readonly top: number; readonly bottom: number };
  /** True when the warning was asked for without a pointer, so it should take the focus. */
  readonly viaKeyboard: boolean;
}

export interface SpellRequestsOptions {
  open: (request: SpellingRequest) => void;
  /** The warning on screen, if any, is out of date. */
  dismiss: () => void;
}

function request(
  view: EditorView,
  misspelling: Misspelling,
  viaKeyboard: boolean,
): SpellingRequest {
  const start = view.coordsAtPos(misspelling.from);
  const end = view.coordsAtPos(misspelling.to);
  return {
    misspelling,
    anchor: { left: start.left, top: start.top, bottom: end.bottom },
    viaKeyboard,
  };
}

/** How the author opens the warning of a marked word: click, tap, Shift+F10 or the menu key. */
export const SpellRequests = Extension.create<SpellRequestsOptions>({
  name: 'spellRequests',
  addOptions: () => ({ open: () => undefined, dismiss: () => undefined }),
  addProseMirrorPlugins() {
    const { options } = this;
    return [
      new Plugin({
        props: {
          handleClick: (view, position) => {
            const found = misspellingAt(view.state, position);
            if (found) options.open(request(view, found, false));
            else options.dismiss();
            return false; // the cursor still goes where the author clicked
          },
          handleKeyDown: (view, event) => {
            if (event.key === 'Escape') options.dismiss();
            const asks = event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey);
            const found = asks ? misspellingAt(view.state, view.state.selection.head) : null;
            if (!found) return false;
            event.preventDefault();
            options.open(request(view, found, true));
            return true;
          },
        },
        view: () => ({
          update: (view, previous) => {
            if (!view.state.doc.eq(previous.doc)) options.dismiss();
          },
        }),
      }),
    ];
  },
});

/** What a page can do with the marks of one of its editors. */
export interface SpellSurface {
  /** The marked words, in order. */
  misspellings(): Misspelling[];
  /** Goes to a marked word and asks for its warning. */
  reveal(misspelling: Misspelling): void;
  /** Puts the chosen suggestion in place of the word. False when it could not. */
  replace(misspelling: Misspelling, replacement: string): boolean;
  focus(): void;
}

export function spellSurface(
  editor: () => Editor | null,
  open: (request: SpellingRequest) => void,
): SpellSurface {
  return {
    misspellings: () => {
      const current = editor();
      return current ? misspellings(current.state) : [];
    },
    reveal: (misspelling) => {
      const view = editor()?.view;
      if (!view) return;
      const cursor = TextSelection.create(view.state.doc, misspelling.from);
      view.dispatch(view.state.tr.setSelection(cursor).scrollIntoView());
      open(request(view, misspelling, true));
    },
    replace: (misspelling, replacement) => {
      const view = editor()?.view;
      return view ? replaceMisspelling(view, misspelling, replacement) : false;
    },
    focus: () => {
      editor()?.view.focus();
    },
  };
}
