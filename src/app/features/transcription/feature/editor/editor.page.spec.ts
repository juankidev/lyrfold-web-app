import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import type { Editor } from '@tiptap/core';
import { of, throwError } from 'rxjs';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { FormatSpan } from '../../../../shared/utils/rich-text';
import { RichTextEditor } from '../../../../shared/ui/rich-text-editor/rich-text-editor';
import { SingleLineEditor } from '../../../../shared/ui/single-line-editor/single-line-editor';
import { SpellChecker, SpellLanguage } from '../../../../shared/spell-check/spell-checker';
import { SPELL_CHECKER } from '../../../../shared/spell-check/spell-checker.token';
import { IgnoredWordsClient } from '../../data/ignored-words/ignored-words.client';
import { IgnoredWord, ReviewPoem, Transcription } from '../../data/transcription.model';
import { EditorPage } from './editor.page';
import { EditorSaveState, EditorStatus, EditorStore } from './editor.store';
import { IgnoredWordsStore } from './ignored-words.store';
import { SpellingStore } from './spelling.store';

const EN = {
  transcription: {
    status: {
      draft: 'Draft',
      in_review: 'In review',
      completed: 'Completed',
      archived: 'Archived',
    },
    poem: { untitled: 'Untitled' },
    review: { back: 'Back to library', retry: 'Try again', notFound: 'Not found' },
    viewer: { page: 'Page {{number}}', pages: 'Pages', pageAlt: 'Page' },
    editor: {
      eyebrow: 'Final text · version {{number}}',
      textLabel: 'Poem text',
      format: {
        toolbar: 'Text formatting',
        italic: 'Italic',
        bold: 'Bold',
        underline: 'Underline',
        undo: 'Undo',
        redo: 'Redo',
      },
      titleLabel: 'Poem title',
      status: 'Status',
      statusLabel: 'Poem status',
      poemFailed: 'Could not save that change',
      export: 'Export',
      markFinal: 'Mark as final',
      final: 'Final',
      manuscript: 'Manuscript',
      addPages: 'Add pages',
      addPagesHint: 'Only the new pages are read.',
      versions: 'Versions',
      version: 'Version {{number}} · {{source}}',
      sources: { ai: 'Transcription', mixed: 'Mixed', manual: 'Your edits' },
      saving: 'Saving…',
      pendingSave: 'Changes not saved yet',
      savedAt: 'All changes saved · {{time}}',
      saveFailed: 'Could not save',
      finalizeFailed: 'Could not finalize',
      loading: 'Loading',
      failed: 'Failed',
      noPages: 'No photo yet.',
      spelling: {
        language: 'Spelling language',
        next: 'Next spelling issue',
        unavailable: 'Spell checking is not available',
        dialog: 'Spelling',
        suggestions: 'Suggestions',
        loading: 'Looking for suggestions…',
        none: 'No suggestions for this word.',
        close: 'Close',
        ignore: 'Ignore word',
        ignoredNotice: '“{{word}}” won’t be marked.',
        replacedInTitle: '“{{word}}” replaced in the title.',
        undo: 'Undo',
        problem: {
          load: 'Ignored words not loaded',
          add: 'Ignored word not saved',
          remove: 'Word not restored',
        },
      },
      ignored: {
        title: 'Ignored words',
        empty: 'Words you ignore appear here.',
        restore: 'Remove',
        restoreLabel: 'Stop ignoring “{{word}}”',
      },
    },
  },
};

const VERSION: Transcription = {
  id: 't2',
  poemId: 'p7',
  versionNumber: 2,
  status: 'draft',
  source: 'mixed',
  content: 'Hello',
  uncertainSpans: [],
  formatSpans: [],
  createdAt: '2026-12-03T09:15:00Z',
};

/** Stands in for the store: the page only reads its signals and calls its methods. */
class FakeStore {
  readonly status = signal<EditorStatus>('ready');
  readonly poem = signal<ReviewPoem>({
    id: 'p7',
    title: 'Marea',
    status: 'in_review',
    language: null,
  });
  readonly pages = signal([{ id: 'a', pageNumber: 1, imageUrl: null, rotation: 0, crop: null }]);
  readonly versions = signal([VERSION]);
  readonly current = signal<Transcription | null>(VERSION);
  readonly content = signal('Hello');
  readonly spans = signal<readonly FormatSpan[]>([{ start: 0, end: 5, type: 'italic' }]);
  readonly saveState = signal<EditorSaveState>('idle');
  readonly savedAt = signal<Date | null>(null);
  readonly dirty = signal(false);
  readonly isFinal = signal(false);
  readonly busy = signal(false);
  readonly finalizeFailed = signal(false);
  readonly poemProblem = signal(false);
  renameTitle = vi.fn();
  setStatus = vi.fn();
  load = vi.fn();
  edit = vi.fn();
  saveNow = vi.fn();
  finalize = vi.fn();
  setLanguage = vi.fn();
}

const WRONG = ['ausensia', 'corazon'];

const flag = async (_language: SpellLanguage, words: readonly string[]) =>
  new Set(words.filter((word) => WRONG.includes(word)));

const checker = {
  check: vi.fn(flag),
  suggest: vi.fn(async (_language: SpellLanguage, word: string) =>
    word === 'corazon' ? ['corazón'] : ['ausencia'],
  ),
  dispose: vi.fn(),
} satisfies SpellChecker;

let stored: IgnoredWord[] = [];

const ignoredClient = {
  list: vi.fn(() => of([...stored])),
  add: vi.fn((word: string) => {
    const added = { id: `id-${word}`, word };
    stored.push(added);
    return of(added);
  }),
  remove: vi.fn((id: string) => {
    stored = stored.filter((w) => w.id !== id);
    return of(undefined);
  }),
};

describe('EditorPage', () => {
  let fixture: ComponentFixture<EditorPage>;
  let store: FakeStore;

  // JSDOM has no layout. ProseMirror asks for rectangles to place the warning of a word.
  beforeAll(() => {
    const empty = () => ({ x: 0, y: 0, top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 });
    Range.prototype.getBoundingClientRect = empty as () => DOMRect;
    Range.prototype.getClientRects = () =>
      ({ length: 0, item: () => null, [Symbol.iterator]: [][Symbol.iterator] }) as never;
    document.elementFromPoint = () => null;
  });

  beforeEach(async () => {
    vi.clearAllMocks();
    checker.check.mockImplementation(flag);
    stored = [];
    await TestBed.configureTestingModule({
      imports: [
        EditorPage,
        TranslocoTestingModule.forRoot({
          langs: { en: EN },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
        }),
      ],
      providers: [
        provideRouter([]),
        { provide: EditorStore, useClass: FakeStore },
        SpellingStore,
        IgnoredWordsStore,
        { provide: IgnoredWordsClient, useValue: ignoredClient },
        { provide: SPELL_CHECKER, useValue: checker },
      ],
    }).compileComponents();
    store = TestBed.inject(EditorStore) as unknown as FakeStore;
    fixture = TestBed.createComponent(EditorPage);
    fixture.componentRef.setInput('id', 'p7');
    fixture.autoDetectChanges();
    await fixture.whenStable();
  });

  const el = (): HTMLElement => fixture.nativeElement;
  const text = (): HTMLElement => el().querySelector<HTMLElement>('.lyr-rte__content')!;
  const editor = () =>
    fixture.debugElement.query(By.directive(RichTextEditor)).componentInstance as RichTextEditor;
  const note = (): string => el().querySelector('.note')?.textContent?.trim() ?? '';
  async function settle(): Promise<void> {
    await fixture.whenStable();
  }
  const titleField = (): HTMLElement => el().querySelector<HTMLElement>('.lyr-sle__content')!;
  const titleEditor = (): Editor =>
    (
      fixture.debugElement.query(By.directive(SingleLineEditor)).componentInstance as unknown as {
        editor: Editor;
      }
    ).editor;
  const typeTitle = (value: string) =>
    titleEditor().chain().selectAll().insertContent({ type: 'text', text: value }).run();

  it('loads the poem in the route and shows its text and version', () => {
    expect(store.load).toHaveBeenCalledWith('p7');
    expect(text().textContent).toBe('Hello');
    expect(text().querySelector('em')?.textContent).toBe('Hello');
    expect(el().querySelector('.eyebrow')?.textContent).toContain('version 2');
  });

  it('sends the text and its formatting to the store when the user edits', () => {
    editor().changed.emit({ content: 'Hello world', spans: [{ start: 6, end: 11, type: 'bold' }] });

    expect(store.edit).toHaveBeenCalledWith('Hello world', [{ start: 6, end: 11, type: 'bold' }]);
  });

  it('offers italic, bold and underline in the language of the screen', () => {
    const names = Array.from(el().querySelectorAll('.lyr-rte__toolbar button')).map((b) =>
      b.getAttribute('aria-label'),
    );

    expect(names).toEqual(['Italic', 'Bold', 'Underline', 'Undo', 'Redo']);
    expect(text().getAttribute('aria-label')).toBe('Poem text');
  });

  it('links to the export of the same poem', () => {
    const link = Array.from(el().querySelectorAll('a')).find((a) =>
      a.textContent?.includes('Export'),
    );

    expect(link?.getAttribute('href')).toBe('/poems/p7/export');
  });

  it('offers to add pages, which opens the capture screen of the same poem', () => {
    const link = Array.from(el().querySelectorAll('a')).find((a) =>
      a.textContent?.includes('Add pages'),
    );

    expect(link?.getAttribute('href')).toBe('/poems/p7/manuscript');
    expect(el().textContent).toContain('Only the new pages are read.');
  });

  it('marks the text as final, and can not do it twice', async () => {
    const button = () =>
      Array.from(el().querySelectorAll('button')).find((b) =>
        /Mark as final|Final/.test(b.textContent ?? ''),
      )!;

    button().click();
    expect(store.finalize).toHaveBeenCalled();

    store.isFinal.set(true);
    await settle();
    expect(button().textContent).toContain('Final');
    expect(button().disabled).toBe(true);
  });

  it('says what happens to the changes: pending, saving, saved, failed', async () => {
    expect(note()).toBe('');

    store.dirty.set(true);
    await settle();
    expect(note()).toBe('Changes not saved yet');

    store.saveState.set('saving');
    await settle();
    expect(note()).toBe('Saving…');

    store.saveState.set('saved');
    store.dirty.set(false);
    store.savedAt.set(new Date(2026, 11, 3, 10, 42));
    await settle();
    expect(note()).toBe('All changes saved · 10:42');

    store.saveState.set('error');
    store.dirty.set(true);
    await settle();
    expect(note()).toBe('Could not save');
  });

  it('offers to try again after a failed save', async () => {
    store.saveState.set('error');
    store.dirty.set(true);
    await settle();

    Array.from(el().querySelectorAll('button'))
      .find((b) => b.textContent?.includes('Try again'))
      ?.click();

    expect(store.saveNow).toHaveBeenCalled();
  });

  it('shows the title in a field and saves it when the user leaves it', () => {
    expect(titleField().textContent).toBe('Marea');

    typeTitle('Mar adentro');
    titleField().dispatchEvent(new FocusEvent('blur'));

    expect(store.renameTitle).toHaveBeenCalledWith('Mar adentro');
  });

  it('shows a translated placeholder for a poem without a title', async () => {
    store.poem.set({ id: 'p7', title: '', status: 'in_review', language: null });
    await settle();

    expect(el().querySelector('h1')?.textContent).toContain('Untitled');
    expect(titleField().getAttribute('data-placeholder')).toBe('Untitled');
  });

  it('changes the status of the poem', () => {
    const select = el().querySelector<HTMLSelectElement>('select[aria-label="Poem status"]')!;
    expect(select.value).toBe('in_review');

    select.value = 'archived';
    select.dispatchEvent(new Event('change'));

    expect(store.setStatus).toHaveBeenCalledWith('archived');
  });

  it('says so when the title or status could not be saved', async () => {
    store.poemProblem.set(true);
    await settle();

    expect(el().querySelector('[role="alert"]')?.textContent).toContain(
      'Could not save that change',
    );
  });

  it('shows the thumbnails when the poem has pages', () => {
    expect(el().querySelector('lyr-page-thumbnails')).not.toBeNull();
    expect(el().textContent).not.toContain('No photo');
  });

  it('hides the thumbnails of a poem without pages, but still lets a photo be added later', async () => {
    store.pages.set([]);
    await settle();

    expect(el().querySelector('lyr-page-thumbnails')).toBeNull();
    expect(el().textContent).toContain('No photo');
    const link = Array.from(el().querySelectorAll('a')).find((a) =>
      a.textContent?.includes('Add pages'),
    );
    expect(link?.getAttribute('href')).toBe('/poems/p7/manuscript');
    expect(text()).not.toBeNull();
  });

  describe('spelling', () => {
    beforeEach(async () => {
      store.poem.set({ id: 'p7', title: 'La ausensia', status: 'draft', language: 'es' });
      store.content.set('mi corazon');
      store.spans.set([{ start: 3, end: 10, type: 'italic' }]);
      await settle();
    });

    const marked = (): string[] =>
      Array.from(el().querySelectorAll('.lyr-misspelled'), (e) => e.textContent ?? '');
    const whenMarked = () => vi.waitFor(() => expect(marked()).toEqual(['ausensia', 'corazon']));
    const dialog = (): HTMLElement | null => el().querySelector('[role="dialog"]');
    const suggestion = (): HTMLButtonElement | null => el().querySelector('.suggestion');
    const nextButton = (): HTMLButtonElement | undefined =>
      Array.from(el().querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Next spelling issue'),
      );
    const language = (): HTMLSelectElement =>
      el().querySelector<HTMLSelectElement>('select[aria-label="Spelling language"]')!;

    async function openNext(expected: string): Promise<void> {
      nextButton()!.click();
      await vi.waitFor(() => expect(suggestion()?.textContent?.trim()).toBe(expected));
      await settle();
    }

    it('marks the errors of the title and of the text, each once, without changing them', async () => {
      await whenMarked();

      expect(titleField().getAttribute('lang')).toBe('es');
      expect(text().getAttribute('lang')).toBe('es');
      expect(titleField().getAttribute('spellcheck')).toBe('false');
      expect(store.edit).not.toHaveBeenCalled();
      expect(store.renameTitle).not.toHaveBeenCalled();
    });

    it('shows the language in use, named in itself, and lets the author correct it', () => {
      expect(language().value).toBe('es');
      expect(Array.from(language().options, (o) => o.textContent?.trim())).toEqual([
        'Español',
        'English',
      ]);

      language().value = 'en';
      language().dispatchEvent(new Event('change'));

      expect(store.setLanguage).toHaveBeenCalledWith('en');
    });

    it('uses the interface language for a poem too short to tell, keeping the control', async () => {
      store.poem.set({ id: 'p8', title: '', status: 'draft', language: null });
      store.content.set('Marea');
      await settle();

      expect(language().value).toBe('en');
    });

    it('goes through the warnings of the title and the text, moving the focus to each', async () => {
      await whenMarked();

      await openNext('ausencia');
      expect(document.activeElement).toBe(suggestion());
      await openNext('corazón');
      expect(suggestion()!.getAttribute('lang')).toBe('es');
      await openNext('ausencia');
    });

    it('closes the warning with Escape and returns to the field', async () => {
      await whenMarked();
      await openNext('ausencia');
      await openNext('corazón');

      dialog()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await settle();

      expect(dialog()).toBeNull();
      await vi.waitFor(() => expect(document.activeElement).toBe(text()));
    });

    it('replaces a word of the text only when the author picks a suggestion', async () => {
      await whenMarked();
      await openNext('ausencia');
      await openNext('corazón');

      suggestion()!.click();
      await settle();

      expect(store.edit).toHaveBeenCalledWith('mi corazón', [
        { start: 3, end: 10, type: 'italic' },
      ]);
      expect(dialog()).toBeNull();
    });

    it('saves the title right after a replacement in it', async () => {
      await whenMarked();
      await openNext('ausencia');

      suggestion()!.click();
      await settle();

      expect(store.renameTitle).toHaveBeenLastCalledWith('La ausencia');
      expect(dialog()).toBeNull();
    });

    const titleNotice = (): HTMLElement | null => el().querySelector('.title-undo');
    const confirmTitle = (title: string) =>
      store.poem.set({ id: 'p7', title, status: 'draft', language: 'es' });

    async function replaceInTitle(): Promise<void> {
      await whenMarked();
      await openNext('ausencia');
      suggestion()!.click();
      await settle();
    }

    it('offers a button to undo a replacement in the title, once it is saved', async () => {
      await replaceInTitle();
      expect(titleNotice()).toBeNull();

      confirmTitle('La ausencia');
      await settle();
      expect(titleNotice()!.textContent).toContain('\u201causensia\u201d replaced in the title.');

      titleNotice()!.querySelector('button')!.click();
      await settle();

      expect(titleField().textContent).toBe('La ausensia');
      expect(store.renameTitle).toHaveBeenLastCalledWith('La ausensia');
      expect(titleNotice()).toBeNull();
      await vi.waitFor(() => expect(document.activeElement).toBe(titleField()));
    });

    it('withdraws that offer once the author writes more in the title', async () => {
      await replaceInTitle();
      confirmTitle('La ausencia');
      await settle();
      expect(titleNotice()).not.toBeNull();

      typeTitle('La ausencia larga');
      await settle();

      expect(titleNotice()).toBeNull();
    });

    it('has nothing to go to when there are no errors', async () => {
      await whenMarked();

      store.content.set('mi casa');
      store.poem.set({ id: 'p7', title: 'Marea', status: 'draft', language: 'es' });
      await vi.waitFor(() => expect(nextButton()).toBeUndefined());
    });

    const ignoreButton = (): HTMLButtonElement => el().querySelector<HTMLButtonElement>('.ignore')!;
    const notice = (): HTMLElement => el().querySelector<HTMLElement>('.ignored-notice')!;
    const undo = (): HTMLButtonElement | null => notice().querySelector('button');
    const listed = (): string[] =>
      Array.from(el().querySelectorAll('lyr-ignored-words-list .word'), (w) =>
        (w.textContent ?? '').trim(),
      );

    async function ignoreCorazon(): Promise<void> {
      await whenMarked();
      await openNext('ausencia');
      await openNext('coraz\u00f3n');
      ignoreButton().click();
      await settle();
    }

    it('ignores a word in one step, without changing the poem, and lists it', async () => {
      await ignoreCorazon();

      expect(marked()).toEqual(['ausensia']);
      expect(dialog()).toBeNull();
      expect(ignoredClient.add).toHaveBeenCalledWith('corazon');
      expect(listed()).toEqual(['corazon']);
      expect(notice().textContent).toContain('\u201ccorazon\u201d won\u2019t be marked.');
      expect(notice().getAttribute('role')).toBe('status');
      expect(store.edit).not.toHaveBeenCalled();
      await vi.waitFor(() => expect(document.activeElement).toBe(text()));
    });

    it('ignores a word in the title too', async () => {
      await whenMarked();
      await openNext('ausencia');

      ignoreButton().click();
      await settle();

      expect(marked()).toEqual(['corazon']);
      await vi.waitFor(() => expect(document.activeElement).toBe(titleField()));
    });

    it('undoes the ignored word: it is marked again and leaves the list', async () => {
      await ignoreCorazon();

      undo()!.click();
      await settle();

      expect(marked()).toEqual(['ausensia', 'corazon']);
      expect(listed()).toEqual([]);
      expect(ignoredClient.remove).toHaveBeenCalledWith('id-corazon');
      expect(undo()).toBeNull();
      await vi.waitFor(() => expect(document.activeElement).toBe(text()));
    });

    it('does not mark words ignored before, and marks them again once removed', async () => {
      stored = [{ id: 'w1', word: 'corazon' }];
      store.poem.set({ id: 'p9', title: 'La ausensia', status: 'draft', language: 'es' });
      fixture.componentRef.setInput('id', 'p9');
      await settle();
      await vi.waitFor(() => expect(marked()).toEqual(['ausensia']));
      expect(listed()).toEqual(['corazon']);
      expect(undo()).toBeNull();

      el().querySelector<HTMLButtonElement>('lyr-ignored-words-list button')!.click();
      await settle();

      expect(marked()).toEqual(['ausensia', 'corazon']);
      expect(listed()).toEqual([]);
    });

    it('says when a word could not be saved, marks it again and keeps the poem editable', async () => {
      ignoredClient.add.mockReturnValueOnce(throwError(() => new Error('offline')));

      await ignoreCorazon();

      expect(marked()).toEqual(['ausensia', 'corazon']);
      expect(el().textContent).toContain('Ignored word not saved');
      expect(listed()).toEqual([]);
      expect(undo()).toBeNull();
      expect(text().getAttribute('contenteditable')).toBe('true');
    });

    it('checks without the ignored words when they can not be loaded, and says so', async () => {
      ignoredClient.list.mockReturnValueOnce(throwError(() => new Error('offline')));
      fixture.componentRef.setInput('id', 'p9');
      await settle();

      await vi.waitFor(() => expect(el().textContent).toContain('Ignored words not loaded'));
      await whenMarked();
    });

    it('says discreetly that the checker is not available, and the poem stays editable', async () => {
      checker.check.mockRejectedValue(new Error('load'));
      store.content.set('otra palabra');

      await vi.waitFor(() => expect(el().textContent).toContain('Spell checking is not available'));
      expect(text().getAttribute('contenteditable')).toBe('true');
    });
  });
});
