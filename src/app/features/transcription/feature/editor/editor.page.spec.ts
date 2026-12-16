import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Transcription } from '../../data/transcription.model';
import { EditorPage } from './editor.page';
import { EditorSaveState, EditorStatus, EditorStore } from './editor.store';

const EN = {
  transcription: {
    status: { draft: 'Draft', in_review: 'In review', completed: 'Completed', archived: 'Archived' },
    poem: { untitled: 'Untitled' },
    review: { back: 'Back to library', retry: 'Try again', notFound: 'Not found' },
    viewer: { page: 'Page {{number}}', pages: 'Pages', pageAlt: 'Page' },
    editor: {
      eyebrow: 'Final text · version {{number}}',
      textLabel: 'Poem text',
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
  createdAt: '2026-12-03T09:15:00Z',
};

/** Stands in for the store: the page only reads its signals and calls its methods. */
class FakeStore {
  readonly status = signal<EditorStatus>('ready');
  readonly poem = signal({ id: 'p7', title: 'Marea', status: 'in_review' as const });
  readonly pages = signal([{ id: 'a', pageNumber: 1, imageUrl: null, rotation: 0, crop: null }]);
  readonly versions = signal([VERSION]);
  readonly current = signal<Transcription | null>(VERSION);
  readonly content = signal('Hello');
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
}

describe('EditorPage', () => {
  let fixture: ComponentFixture<EditorPage>;
  let store: FakeStore;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        EditorPage,
        TranslocoTestingModule.forRoot({ langs: { en: EN }, translocoConfig: { availableLangs: ['en'], defaultLang: 'en' } }),
      ],
      providers: [provideRouter([]), { provide: EditorStore, useClass: FakeStore }],
    }).compileComponents();
    store = TestBed.inject(EditorStore) as unknown as FakeStore;
    fixture = TestBed.createComponent(EditorPage);
    fixture.componentRef.setInput('id', 'p7');
    fixture.autoDetectChanges();
    await fixture.whenStable();
  });

  const el = (): HTMLElement => fixture.nativeElement;
  const textarea = (): HTMLTextAreaElement => el().querySelector('textarea')!;
  const note = (): string => el().querySelector('.note')?.textContent?.trim() ?? '';
  async function settle(): Promise<void> {
    await fixture.whenStable();
  }

  it('loads the poem in the route and shows its text and version', () => {
    expect(store.load).toHaveBeenCalledWith('p7');
    expect(textarea().value).toBe('Hello');
    expect(el().querySelector('.eyebrow')?.textContent).toContain('version 2');
  });

  it('sends what the user types to the store', () => {
    textarea().value = 'Hello world';
    textarea().dispatchEvent(new Event('input'));

    expect(store.edit).toHaveBeenCalledWith('Hello world');
  });

  it('links to the export of the same poem', () => {
    const link = Array.from(el().querySelectorAll('a')).find((a) => a.textContent?.includes('Export'));

    expect(link?.getAttribute('href')).toBe('/poems/p7/export');
  });

  it('offers to add pages, which opens the capture screen of the same poem', () => {
    const link = Array.from(el().querySelectorAll('a')).find((a) => a.textContent?.includes('Add pages'));

    expect(link?.getAttribute('href')).toBe('/poems/p7/manuscript');
    expect(el().textContent).toContain('Only the new pages are read.');
  });

  it('marks the text as final, and can not do it twice', async () => {
    const button = () => Array.from(el().querySelectorAll('button')).find((b) => /Mark as final|Final/.test(b.textContent ?? ''))!;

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

    Array.from(el().querySelectorAll('button')).find((b) => b.textContent?.includes('Try again'))?.click();

    expect(store.saveNow).toHaveBeenCalled();
  });

  it('shows the title in a field and saves it when the user leaves it', () => {
    const field = el().querySelector<HTMLInputElement>('input.poem-title')!;
    expect(field.value).toBe('Marea');

    field.value = 'Mar adentro';
    field.dispatchEvent(new Event('input'));
    field.dispatchEvent(new Event('blur'));

    expect(store.renameTitle).toHaveBeenCalledWith('Mar adentro');
  });

  it('shows a translated placeholder for a poem without a title', async () => {
    store.poem.set({ id: 'p7', title: '', status: 'in_review' });
    await settle();

    expect(el().querySelector('h1')?.textContent).toContain('Untitled');
    expect(el().querySelector<HTMLInputElement>('input.poem-title')?.placeholder).toBe('Untitled');
  });

  it('changes the status of the poem', () => {
    const select = el().querySelector<HTMLSelectElement>('select')!;
    expect(select.value).toBe('in_review');

    select.value = 'archived';
    select.dispatchEvent(new Event('change'));

    expect(store.setStatus).toHaveBeenCalledWith('archived');
  });

  it('says so when the title or status could not be saved', async () => {
    store.poemProblem.set(true);
    await settle();

    expect(el().querySelector('[role="alert"]')?.textContent).toContain('Could not save that change');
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
    const link = Array.from(el().querySelectorAll('a')).find((a) => a.textContent?.includes('Add pages'));
    expect(link?.getAttribute('href')).toBe('/poems/p7/manuscript');
    expect(textarea()).not.toBeNull();
  });
});
