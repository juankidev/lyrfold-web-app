import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';

import { Button } from '../../../../shared/ui/button/button';
import { RichTextEditor } from '../../../../shared/ui/rich-text-editor/rich-text-editor';
import { SingleLineEditor } from '../../../../shared/ui/single-line-editor/single-line-editor';
import { SpellLanguage } from '../../../../shared/spell-check/spell-checker';
import { SpellingRequest } from '../../../../shared/spell-check/spell-surface';
import { formatTime } from '../../../../shared/utils/format-date';
import { RichText } from '../../../../shared/utils/rich-text';
import { PoemStatus } from '../../data/transcription.model';
import { IgnoredWordsList } from '../../ui/ignored-words-list/ignored-words-list';
import { PageThumbnails } from '../../ui/page-thumbnails/page-thumbnails';
import { PoemBar, STATUS_TONES } from '../../ui/poem-bar/poem-bar';
import { SpellingPopover } from '../../ui/spelling-popover/spelling-popover';
import { VersionList } from '../../ui/version-list/version-list';
import { EditorStore } from './editor.store';
import { IgnoredWordsStore } from './ignored-words.store';
import { SpellingStore } from './spelling.store';

/** The two fields with spelling marks, in reading order. */
type Field = 'title' | 'text';

/** The warning on screen: which marked word, and where to draw it. */
interface Warning {
  readonly field: Field;
  readonly request: SpellingRequest;
  /** Null while they are being looked for. */
  readonly suggestions: readonly string[] | null;
  /** Position inside the writing column. */
  readonly top: number;
  readonly left: number;
}

/** The width of the warning, to keep it inside the column. */
const WARNING_WIDTH = 240;

@Component({
  selector: 'lyr-editor-page',
  imports: [
    RouterLink,
    ReactiveFormsModule,
    TranslocoDirective,
    Button,
    RichTextEditor,
    PoemBar,
    PageThumbnails,
    VersionList,
    SingleLineEditor,
    SpellingPopover,
    IgnoredWordsList,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './editor.page.html',
  styleUrl: './editor.page.scss',
})
export class EditorPage {
  protected readonly store = inject(EditorStore);
  protected readonly spelling = inject(SpellingStore);
  protected readonly ignored = inject(IgnoredWordsStore);
  private readonly transloco = inject(TranslocoService);
  protected readonly tones = STATUS_TONES;
  protected readonly statuses: readonly PoemStatus[] = [
    'draft',
    'in_review',
    'completed',
    'archived',
  ];

  /** Poem id, bound from the route (`poems/:id/editor`). */
  readonly id = input.required<string>();

  /** Spelling languages, each named in itself and never translated. */
  protected readonly languages: readonly { code: SpellLanguage; name: string }[] = [
    { code: 'es', name: 'Español' },
    { code: 'en', name: 'English' },
  ];

  /** The title field. It is saved when the user leaves it or presses Enter. */
  protected readonly title = new FormControl('', { nonNullable: true });
  private readonly titleText = toSignal(this.title.valueChanges, { initialValue: '' });
  private readonly savedTitle = computed(() => this.store.poem()?.title ?? '');

  private readonly writing = viewChild<ElementRef<HTMLElement>>('writing');
  private readonly titleField = viewChild(SingleLineEditor);
  private readonly textField = viewChild(RichTextEditor);
  protected readonly warning = signal<Warning | null>(null);
  /** The last word whose warning was shown, to go on from it. */
  private visited: { readonly field: Field; readonly from: number } | null = null;
  /** Where the last word was ignored, to go back there after undoing. */
  private ignoredIn: Field = 'text';

  /** The last replacement in the title: the word, and the title it left. */
  private readonly replaced = signal<{ word: string; title: string } | null>(null);
  /**
   * The text has an undo button in its toolbar; the title gets one here. Only while the title is
   * as the replacement left it, and saved, so that a late answer can not bring it back.
   */
  protected readonly titleUndo = computed(() => {
    const last = this.replaced();
    const untouched = last?.title === this.titleText() && last.title.trim() === this.savedTitle();
    return untouched ? last.word : null;
  });

  private readonly lang = toSignal(this.transloco.langChanges$, {
    initialValue: this.transloco.getActiveLang(),
  });
  protected readonly savedTime = computed(() => {
    const at = this.store.savedAt();
    return at ? formatTime(at, this.lang()) : '';
  });

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => {
        this.warning.set(null);
        this.replaced.set(null);
        this.visited = null;
        this.store.load(id);
        // Read again for each poem: another device may have changed them.
        this.ignored.load();
      });
    });

    // The title field shows the saved title, and follows it when it changes. Only then: other
    // changes to the poem, such as its language, leave what is being written alone.
    effect(() => {
      this.id();
      const saved = this.savedTitle();
      untracked(() => {
        if (saved !== this.title.value) this.title.setValue(saved);
      });
    });

    // Spelling follows what is on screen. It never changes or saves it.
    effect(() => {
      const poem = this.store.poem();
      if (this.store.status() !== 'ready' || !poem) return;
      const review = {
        poemId: poem.id,
        title: this.titleText(),
        text: this.store.content(),
        chosen: poem.language,
        fallback: this.lang() === 'es' ? ('es' as const) : ('en' as const),
      };
      untracked(() => this.spelling.review(review));
    });
  }

  /** Every change in the editor: the store owns the text and its formatting. */
  protected onText(text: RichText): void {
    this.store.edit(text.content, text.spans);
  }

  protected commitTitle(): void {
    this.store.renameTitle(this.title.value);
  }

  protected onStatus(event: Event): void {
    this.store.setStatus((event.target as HTMLSelectElement).value as PoemStatus);
  }

  protected onLanguage(event: Event): void {
    this.store.setLanguage((event.target as HTMLSelectElement).value as SpellLanguage);
  }

  protected openWarning(field: Field, request: SpellingRequest): void {
    const column = this.writing()?.nativeElement.getBoundingClientRect();
    if (!column) return;
    const room = Math.max(0, column.width - WARNING_WIDTH);
    this.visited = { field, from: request.misspelling.from };
    this.warning.set({
      field,
      request,
      suggestions: null,
      top: request.anchor.bottom - column.top + 4,
      left: Math.min(Math.max(0, request.anchor.left - column.left), room),
    });
    void this.spelling.suggest(request.misspelling.word).then((suggestions) =>
      // Unless the author has moved on to something else meanwhile.
      this.warning.update((now) => (now?.request === request ? { ...now, suggestions } : now)),
    );
  }

  /** Goes to the marked word after the last one shown, in the title or the text. */
  protected nextWarning(): void {
    const marked = (['title', 'text'] as const).flatMap(
      (field) =>
        this.surface(field)
          ?.misspellings()
          .map((misspelling) => ({ field, misspelling })) ?? [],
    );
    const last = this.visited;
    const after = last
      ? marked.find(({ field, misspelling }) =>
          field === last.field ? misspelling.from > last.from : field === 'text',
        )
      : undefined;
    const next = after ?? marked[0];
    if (next) this.surface(next.field)?.reveal(next.misspelling);
  }

  protected replaceWord(suggestion: string): void {
    const warning = this.warning();
    if (!warning) return;
    const surface = this.surface(warning.field);
    this.warning.set(null);
    if (!surface?.replace(warning.request.misspelling, suggestion)) return;
    surface.focus();
    // The title is otherwise saved on leaving it, which may already have happened.
    if (warning.field === 'title') {
      this.replaced.set({ word: warning.request.misspelling.word, title: this.title.value });
      this.commitTitle();
    }
  }

  protected undoTitle(): void {
    this.replaced.set(null);
    this.titleField()?.undo();
    this.surface('title')?.focus();
    this.commitTitle();
  }

  protected ignoreWord(): void {
    const warning = this.warning();
    if (!warning) return;
    this.warning.set(null);
    this.ignoredIn = warning.field;
    this.ignored.ignore(warning.request.misspelling.word);
    this.surface(warning.field)?.focus();
  }

  protected undoIgnore(word: string): void {
    this.ignored.restore(word);
    this.surface(this.ignoredIn)?.focus();
  }

  protected closeWarning(restoreFocus: boolean): void {
    const warning = this.warning();
    this.warning.set(null);
    if (warning && restoreFocus) this.surface(warning.field)?.focus();
  }

  private surface(field: Field) {
    return (field === 'title' ? this.titleField() : this.textField())?.spelling;
  }

  protected reload(): void {
    this.store.load(this.id());
  }
}
