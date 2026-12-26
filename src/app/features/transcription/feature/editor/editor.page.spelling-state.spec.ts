import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import type { Editor } from '@tiptap/core';
import { of } from 'rxjs';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { SpellChecker } from '../../../../shared/spell-check/spell-checker';
import { SPELL_CHECKER } from '../../../../shared/spell-check/spell-checker.token';
import { RichTextEditor } from '../../../../shared/ui/rich-text-editor/rich-text-editor';
import { SingleLineEditor } from '../../../../shared/ui/single-line-editor/single-line-editor';
import { IgnoredWordsClient } from '../../data/ignored-words/ignored-words.client';
import {
  ManuscriptPagesClient,
  ReviewPoemClient,
  TranscriptionClient,
} from '../../data/review/review.clients';
import { ReviewPoem, Transcription } from '../../data/transcription.model';
import { EditorPage } from './editor.page';
import { EditorStore } from './editor.store';
import { IgnoredWordsStore } from './ignored-words.store';
import { SpellingStore } from './spelling.store';

/** The page with the real editor store: how spelling and saving live together. */

const poem = (status: ReviewPoem['status']): ReviewPoem => ({
  id: 'p7',
  title: 'Marea',
  status,
  language: 'es',
});

const version = (status: Transcription['status']): Transcription => ({
  id: 't2',
  poemId: 'p7',
  versionNumber: 2,
  status,
  source: 'mixed',
  content: 'mi corazon',
  uncertainSpans: [],
  formatSpans: [],
  createdAt: '2026-12-03T09:15:00Z',
});

const check = vi.fn<SpellChecker['check']>();
const poems = { get: vi.fn(), update: vi.fn() };
const transcriptions = { list: vi.fn(), save: vi.fn(), finalize: vi.fn(), startManual: vi.fn() };

describe('EditorPage, spelling and the state of the poem', () => {
  let fixture: ComponentFixture<EditorPage>;

  // JSDOM has no layout, and ProseMirror asks for rectangles when the text changes.
  beforeAll(() => {
    const empty = () => ({ x: 0, y: 0, top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 });
    Range.prototype.getBoundingClientRect = empty as () => DOMRect;
    Range.prototype.getClientRects = () =>
      ({ length: 0, item: () => null, [Symbol.iterator]: [][Symbol.iterator] }) as never;
    document.elementFromPoint = () => null;
  });

  beforeEach(() => vi.clearAllMocks());

  async function open(status: ReviewPoem['status'], text: Transcription['status']): Promise<void> {
    poems.get.mockReturnValue(of(poem(status)));
    poems.update.mockImplementation((_id, patch) => of({ ...poem(status), ...patch }));
    transcriptions.list.mockReturnValue(of([version(text)]));
    transcriptions.save.mockImplementation((_id, save) =>
      of({ ...version(text), content: save.content }),
    );
    transcriptions.finalize.mockReturnValue(of(version('final')));

    await TestBed.configureTestingModule({
      imports: [
        EditorPage,
        TranslocoTestingModule.forRoot({
          langs: { en: {} },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
        }),
      ],
      providers: [
        provideRouter([]),
        EditorStore,
        SpellingStore,
        IgnoredWordsStore,
        { provide: ReviewPoemClient, useValue: poems },
        { provide: ManuscriptPagesClient, useValue: { list: () => of([]) } },
        { provide: TranscriptionClient, useValue: transcriptions },
        { provide: IgnoredWordsClient, useValue: { list: () => of([]) } },
        { provide: SPELL_CHECKER, useValue: { check, suggest: vi.fn(), dispose: vi.fn() } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(EditorPage);
    fixture.componentRef.setInput('id', 'p7');
    fixture.autoDetectChanges();
    await fixture.whenStable();
  }

  const el = (): HTMLElement => fixture.nativeElement;
  const editorOf = (component: typeof RichTextEditor | typeof SingleLineEditor): Editor =>
    (
      fixture.debugElement.query(By.directive(component)).componentInstance as unknown as {
        editor: Editor;
      }
    ).editor;
  const type = (words: string) => editorOf(RichTextEditor).commands.insertContentAt(11, words);
  const finalButton = (): HTMLButtonElement =>
    Array.from(el().querySelectorAll('button')).find((b) =>
      /editor\.(markFinal|final)/.test(b.textContent ?? ''),
    )!;
  const marked = (): string[] =>
    Array.from(el().querySelectorAll('.lyr-misspelled'), (e) => e.textContent ?? '');

  describe('with the checker failed', () => {
    beforeEach(async () => {
      check.mockRejectedValue(new Error('load'));
      await open('in_review', 'draft');
      await vi.waitFor(() => expect(el().textContent).toContain('editor.spelling.unavailable'));
    });

    it('still saves the text and the title', async () => {
      type(' herido');
      editorOf(SingleLineEditor).commands.insertContentAt(6, ' alta');
      el().querySelector('.lyr-sle__content')!.dispatchEvent(new FocusEvent('blur'));

      expect(poems.update).toHaveBeenCalledWith('p7', { title: 'Marea alta' });
      await vi.waitFor(
        () =>
          expect(transcriptions.save).toHaveBeenCalledWith('t2', {
            content: 'mi corazon herido',
            formatSpans: [],
          }),
        { timeout: 3000 },
      );
    });

    it('still finalizes, saving the pending text first', async () => {
      type(' herido');

      finalButton().click();
      await fixture.whenStable();

      expect(transcriptions.save).toHaveBeenCalledWith('t2', {
        content: 'mi corazon herido',
        formatSpans: [],
      });
      expect(transcriptions.finalize).toHaveBeenCalledWith('t2');
      expect(finalButton().disabled).toBe(true);
    });
  });

  it('checks the spelling of a completed poem with a final text, without saving it', async () => {
    check.mockImplementation(async (_language, words) => new Set(words.filter((w) => w !== 'mi')));

    await open('completed', 'final');

    await vi.waitFor(() => expect(marked()).toEqual(['Marea', 'corazon']));
    expect(finalButton().disabled).toBe(true);
    expect(transcriptions.save).not.toHaveBeenCalled();
    expect(poems.update).not.toHaveBeenCalled();
  });
});
