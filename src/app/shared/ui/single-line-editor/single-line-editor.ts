import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  ElementRef,
  forwardRef,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { Editor, JSONContent } from '@tiptap/core';
import Document from '@tiptap/extension-document';
import Paragraph from '@tiptap/extension-paragraph';
import Text from '@tiptap/extension-text';
import { UndoRedo } from '@tiptap/extensions';

import { setMisspelled, SpellMarks } from '../../spell-check/spell-plugin';
import { SpellingRequest, SpellRequests, spellSurface } from '../../spell-check/spell-surface';

/** A document with exactly one line. */
const OneLine = Document.extend({ content: 'paragraph' });

const singleLine = (text: string): string => text.replace(/[\r\n]+/g, ' ');

function toDoc(text: string): JSONContent {
  return {
    type: 'doc',
    content: [{ type: 'paragraph', content: text ? [{ type: 'text', text }] : [] }],
  };
}

/**
 * A one line plain text field that can mark misspelled words, which an `<input>` can not. It is a
 * form control: its value is the text. Long text wraps instead of scrolling sideways.
 */
@Component({
  selector: 'lyr-single-line-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The editor builds its own DOM, which component-scoped styles can not reach.
  encapsulation: ViewEncapsulation.None,
  templateUrl: './single-line-editor.html',
  styleUrl: './single-line-editor.scss',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => SingleLineEditor),
      multi: true,
    },
  ],
})
export class SingleLineEditor implements ControlValueAccessor {
  /** Accessible name of the field. */
  readonly label = input.required<string>();
  readonly placeholder = input('');
  /** Language of the text. */
  readonly lang = input('');
  /** The words to mark as misspelled. */
  readonly misspelled = input<ReadonlySet<string>>(new Set());

  readonly blurred = output<void>();
  /** The author pressed Enter. */
  readonly submitted = output<void>();
  readonly spellingRequested = output<SpellingRequest>();
  readonly spellingDismissed = output<void>();

  readonly spelling = spellSurface(
    () => this.editor,
    (request) => this.spellingRequested.emit(request),
  );

  private readonly surface = viewChild.required<ElementRef<HTMLElement>>('surface');
  private editor: Editor | null = null;
  private readonly ready = signal(false);
  private value = '';
  private disabled = false;
  private onChange: (value: string) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  constructor() {
    afterNextRender(() => {
      this.editor = this.createEditor();
      this.ready.set(true);
    });
    inject(DestroyRef).onDestroy(() => {
      this.editor?.destroy();
      this.editor = null;
    });

    // The attributes are read from the inputs, so a change needs a new (empty) transaction.
    effect(() => {
      if (!this.ready()) return;
      this.label();
      this.placeholder();
      this.lang();
      untracked(() => this.refresh());
    });
    effect(() => {
      if (!this.ready()) return;
      const words = this.misspelled();
      untracked(() => {
        if (this.editor) setMisspelled(this.editor.view, words);
      });
    });
  }

  writeValue(value: string | null): void {
    this.value = singleLine(value ?? '');
    const editor = this.editor;
    if (!editor || editor.state.doc.textContent === this.value) return;
    editor
      .chain()
      .setMeta('addToHistory', false)
      .setContent(toDoc(this.value), { emitUpdate: false })
      .run();
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  /** Takes back the last change, for screens without a keyboard. */
  undo(): void {
    this.editor?.commands.undo();
  }

  setDisabledState(disabled: boolean): void {
    this.disabled = disabled;
    this.editor?.setEditable(!disabled, false);
    this.refresh();
  }

  private refresh(): void {
    this.editor?.view.dispatch(this.editor.state.tr);
  }

  private createEditor(): Editor {
    return new Editor({
      element: this.surface().nativeElement,
      extensions: [
        OneLine,
        Paragraph,
        Text,
        UndoRedo,
        SpellMarks,
        SpellRequests.configure({
          open: (request) => this.spellingRequested.emit(request),
          dismiss: () => this.spellingDismissed.emit(),
        }),
      ],
      content: toDoc(this.value),
      editable: !this.disabled,
      editorProps: {
        attributes: (state) => ({
          class: 'lyr-sle__content',
          role: 'textbox',
          'aria-multiline': 'false',
          'aria-label': this.label(),
          'aria-placeholder': this.placeholder(),
          'aria-keyshortcuts': 'Shift+F10',
          'aria-disabled': String(this.disabled),
          spellcheck: 'false',
          lang: this.lang(),
          ...(state.doc.textContent ? {} : { 'data-placeholder': this.placeholder() }),
        }),
        handleKeyDown: (view, event) => {
          if (event.key !== 'Enter' || view.composing) return false;
          event.preventDefault();
          this.submitted.emit();
          return true;
        },
        handlePaste: (view, event) => {
          const text = event.clipboardData?.getData('text/plain');
          if (!text) return false;
          event.preventDefault();
          view.dispatch(view.state.tr.insertText(singleLine(text)).scrollIntoView());
          return true;
        },
        handleDOMEvents: {
          blur: () => {
            this.onTouched();
            this.blurred.emit();
            return false;
          },
        },
      },
      onUpdate: ({ editor }) => {
        this.value = editor.state.doc.textContent;
        this.onChange(this.value);
      },
    });
  }
}
