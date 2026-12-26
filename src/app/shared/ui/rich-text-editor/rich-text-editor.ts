import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import { Editor, Extension } from '@tiptap/core';
import Bold from '@tiptap/extension-bold';
import Document from '@tiptap/extension-document';
import Italic from '@tiptap/extension-italic';
import Paragraph from '@tiptap/extension-paragraph';
import Text from '@tiptap/extension-text';
import Underline from '@tiptap/extension-underline';
import { UndoRedo } from '@tiptap/extensions';
import { Fragment, Slice } from '@tiptap/pm/model';

import {
  docToText,
  FormatType,
  FormatSpan,
  normalizeSpans,
  plainTextToParagraphs,
  RichText,
  sameSpans,
  textToDoc,
} from '../../utils/rich-text';
import { setMisspelled, SpellMarks } from '../../spell-check/spell-plugin';
import { SpellingRequest, SpellRequests, spellSurface } from '../../spell-check/spell-surface';

interface FormatTool {
  readonly type: FormatType;
  readonly glyph: string;
  readonly key: 'B' | 'I' | 'U';
  readonly label: () => string;
}

/** Shift+Enter starts a new line like Enter does: a poem's lines are paragraphs, never `<br>`. */
const ShiftEnterNewLine = Extension.create({
  name: 'shiftEnterNewLine',
  addKeyboardShortcuts() {
    return { 'Shift-Enter': () => this.editor.commands.splitBlock() };
  },
});

/** Space, in pixels, kept between the cursor and the edges of the window while writing. */
const CURSOR_ROOM = { top: 80, right: 0, bottom: 160, left: 0 };

/**
 * Plain text with italic, bold and underline, in an editor (TipTap/ProseMirror) that keeps the
 * text as it is: one paragraph per line, whitespace preserved. It knows nothing about the
 * poem: it takes the text and its spans, and tells the parent when either changes.
 * Every label comes from the parent, so translations stay in the feature.
 */
@Component({
  selector: 'lyr-rich-text-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The editor builds its own DOM, which component-scoped styles can not reach.
  encapsulation: ViewEncapsulation.None,
  templateUrl: './rich-text-editor.html',
  styleUrl: './rich-text-editor.scss',
})
export class RichTextEditor {
  /** The text, with `\n` between lines. */
  readonly value = input('');
  /** Italic, bold and underline ranges over `value` (JS string indices). */
  readonly spans = input<readonly FormatSpan[]>([]);
  /** Accessible name of the text area. */
  readonly label = input.required<string>();
  readonly disabled = input(false);

  readonly toolbarLabel = input.required<string>();
  readonly italicLabel = input.required<string>();
  readonly boldLabel = input.required<string>();
  readonly underlineLabel = input.required<string>();
  readonly undoLabel = input.required<string>();
  readonly redoLabel = input.required<string>();

  /** Language of the text. */
  readonly lang = input('');
  /** The words to mark as misspelled. */
  readonly misspelled = input<ReadonlySet<string>>(new Set());

  /** The user changed the text or its formatting. */
  readonly changed = output<RichText>();
  readonly spellingRequested = output<SpellingRequest>();
  readonly spellingDismissed = output<void>();

  readonly spelling = spellSurface(
    () => this.editor,
    (request) => this.spellingRequested.emit(request),
  );

  private readonly surface = viewChild.required<ElementRef<HTMLElement>>('surface');
  private editor: Editor | null = null;
  private readonly ready = signal(false);

  protected readonly active = signal<Record<FormatType, boolean>>({
    bold: false,
    italic: false,
    underline: false,
  });
  protected readonly canUndo = signal(false);
  protected readonly canRedo = signal(false);

  /** The modifier key shown in tooltips. The shortcuts themselves work with Ctrl and with Cmd. */
  protected readonly modifier = /Mac|iPhone|iPad/.test(globalThis.navigator?.platform ?? '')
    ? '⌘'
    : 'Ctrl';
  protected readonly tools = computed<readonly FormatTool[]>(() => [
    { type: 'italic', glyph: 'I', key: 'I', label: this.italicLabel },
    { type: 'bold', glyph: 'B', key: 'B', label: this.boldLabel },
    { type: 'underline', glyph: 'U', key: 'U', label: this.underlineLabel },
  ]);

  constructor() {
    const destroyRef = inject(DestroyRef);
    // ProseMirror needs a real DOM, so the editor is created once the view is rendered.
    afterNextRender(() => {
      this.editor = this.createEditor();
      this.refreshToolbar();
      this.ready.set(true);
    });
    destroyRef.onDestroy(() => {
      this.editor?.destroy();
      this.editor = null;
    });

    // Parent -> editor, when the text or spans differ from what the editor already shows.
    // Typing makes the parent send back what the editor just said, which matches: nothing happens.
    effect(() => {
      if (!this.ready()) return;
      const [value, spans] = [this.value(), this.spans()];
      untracked(() => this.show(value, spans));
    });
    effect(() => {
      if (!this.ready()) return;
      const editable = !this.disabled();
      this.label(); // the accessible name is read from the editor attributes, so refresh them
      this.lang();
      untracked(() => {
        this.editor?.setEditable(editable, false);
        this.editor?.view.dispatch(this.editor.state.tr);
      });
    });
    effect(() => {
      if (!this.ready()) return;
      const words = this.misspelled();
      untracked(() => {
        if (this.editor) setMisspelled(this.editor.view, words);
      });
    });
  }

  protected toggle(type: FormatType): void {
    const chain = this.editor?.chain().focus();
    if (type === 'bold') chain?.toggleBold().run();
    else if (type === 'italic') chain?.toggleItalic().run();
    else chain?.toggleUnderline().run();
  }

  protected undo(): void {
    this.editor?.chain().focus().undo().run();
  }

  protected redo(): void {
    this.editor?.chain().focus().redo().run();
  }

  private createEditor(): Editor {
    return new Editor({
      element: this.surface().nativeElement,
      extensions: [
        Document,
        Paragraph,
        Text,
        Bold,
        Italic,
        Underline,
        UndoRedo,
        ShiftEnterNewLine,
        SpellMarks,
        SpellRequests.configure({
          open: (request) => this.spellingRequested.emit(request),
          dismiss: () => this.spellingDismissed.emit(),
        }),
      ],
      content: textToDoc(this.value(), this.spans()),
      editable: !this.disabled(),
      editorProps: {
        // The page scrolls on its own before the cursor reaches the bottom of the window.
        scrollThreshold: CURSOR_ROOM,
        scrollMargin: CURSOR_ROOM,
        attributes: () => ({
          class: 'lyr-rte__content',
          role: 'textbox',
          'aria-multiline': 'true',
          'aria-label': this.label(),
          'aria-disabled': String(this.disabled()),
          'aria-keyshortcuts': 'Shift+F10',
          spellcheck: 'false',
          lang: this.lang(),
        }),
        // Pasting never brings formatting in: only the plain text, with its line breaks.
        handlePaste: (view, event) => {
          const text = event.clipboardData?.getData('text/plain');
          if (!text) return false;
          event.preventDefault();
          const normalized = text.replace(/\r\n?/g, '\n');
          if (!normalized.includes('\n')) {
            view.dispatch(view.state.tr.insertText(normalized).scrollIntoView());
          } else {
            const nodes = plainTextToParagraphs(normalized).map((json) =>
              view.state.schema.nodeFromJSON(json),
            );
            // Open on both sides, so the first and last lines join the text around the cursor.
            const slice = new Slice(Fragment.fromArray(nodes), 1, 1);
            view.dispatch(view.state.tr.replaceSelection(slice).scrollIntoView());
          }
          return true;
        },
      },
      onUpdate: ({ editor }) => this.changed.emit(docToText(editor.getJSON())),
      onTransaction: () => this.refreshToolbar(),
    });
  }

  private show(value: string, spans: readonly FormatSpan[]): void {
    const editor = this.editor;
    if (!editor) return;
    const current = docToText(editor.getJSON());
    if (current.content === value && sameSpans(current.spans, normalizeSpans(value, spans))) return;
    editor.commands.setContent(textToDoc(value, spans), { emitUpdate: false });
  }

  private refreshToolbar(): void {
    const editor = this.editor;
    if (!editor) return;
    this.active.set({
      bold: editor.isActive('bold'),
      italic: editor.isActive('italic'),
      underline: editor.isActive('underline'),
    });
    this.canUndo.set(editor.can().undo());
    this.canRedo.set(editor.can().redo());
  }
}
