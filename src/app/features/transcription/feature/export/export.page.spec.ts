import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PoemExport } from '../../data/transcription.model';
import { FILE_DOWNLOADER } from '../../../../shared/utils/download';
import { ExportPage } from './export.page';
import { ExportFailureReason, ExportPhase, ExportStore } from './export.store';

const startDownload = vi.fn();

const EN = {
  transcription: {
    review: { back: 'Back', retry: 'Try again', notFound: 'Not found' },
    export: {
      eyebrow: 'Export',
      heading: 'Take your poem with you',
      lead: 'Choose a format for {{title}}.',
      formatLabel: 'Format',
      formats: {
        docx: { name: 'Word document', description: 'Editable.' },
        pdf: { name: 'PDF', description: 'Fixed.' },
      },
      includePages: 'Include the original manuscript pages',
      download: 'Download {{format}}',
      preparing: 'Preparing your file…',
      cancel: 'Cancel',
      failedReasons: {
        generic: 'We could not prepare your file.',
        NOTHING_TO_EXPORT: 'Nothing to export yet.',
      },
      loading: 'Loading',
      loadFailed: 'Load failed',
    },
  },
};

class FakeStore {
  readonly phase = signal<ExportPhase>('ready');
  readonly failureReason = signal<ExportFailureReason>('generic');
  readonly poem = signal({ id: 'p7', title: 'Marea', status: 'completed' as const });
  readonly hasPages = signal(true);
  load = vi.fn();
  download = vi.fn();
}

describe('ExportPage', () => {
  let fixture: ComponentFixture<ExportPage>;
  let store: FakeStore;

  beforeEach(async () => {
    startDownload.mockClear();
    await TestBed.configureTestingModule({
      imports: [
        ExportPage,
        TranslocoTestingModule.forRoot({
          langs: { en: EN },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
        }),
      ],
      providers: [
        provideRouter([]),
        { provide: ExportStore, useClass: FakeStore },
        { provide: FILE_DOWNLOADER, useValue: startDownload },
      ],
    }).compileComponents();
    store = TestBed.inject(ExportStore) as unknown as FakeStore;
    fixture = TestBed.createComponent(ExportPage);
    fixture.componentRef.setInput('id', 'p7');
    fixture.autoDetectChanges();
    await fixture.whenStable();
  });

  const el = (): HTMLElement => fixture.nativeElement;
  // Angular's radio accessor keeps the value on the directive, not on the DOM input: use the order (Word, then PDF).
  const radio = (format: 'docx' | 'pdf') =>
    el().querySelectorAll<HTMLInputElement>('input[type="radio"]')[format === 'docx' ? 0 : 1];
  const submit = () => el().querySelector<HTMLButtonElement>('button[type="submit"]')!;

  it('loads the poem in the route and offers Word first', () => {
    expect(store.load).toHaveBeenCalledWith('p7');
    expect(el().querySelector('h1')?.textContent).toContain('Take your poem with you');
    expect(radio('docx').checked).toBe(true);
    expect(submit().textContent).toContain('Download .docx');
  });

  it('includes the original pages by default', () => {
    expect(el().querySelector<HTMLInputElement>('input[type="checkbox"]')?.checked).toBe(true);
  });

  it('does not offer the original pages of a poem that has none, and never asks for them', async () => {
    store.hasPages.set(false);
    await fixture.whenStable();

    expect(el().querySelector('input[type="checkbox"]')).toBeNull();

    submit().click();

    expect(store.download).toHaveBeenCalledWith(
      { format: 'docx', includeOriginalPages: false, language: 'en' },
      expect.any(Function),
    );
  });

  it('asks for what was chosen, in the language of the interface', async () => {
    radio('pdf').click();
    el().querySelector<HTMLInputElement>('input[type="checkbox"]')!.click();
    await fixture.whenStable();
    expect(submit().textContent).toContain('Download .pdf');

    submit().click();

    expect(store.download).toHaveBeenCalledWith(
      { format: 'pdf', includeOriginalPages: false, language: 'en' },
      expect.any(Function),
    );
  });

  it('saves the file when the document is ready', () => {
    submit().click();
    const onReady = store.download.mock.calls[0][1] as (file: PoemExport) => void;

    onReady({
      id: 'e1',
      status: 'ready',
      downloadUrl: '/files/e1.docx',
      filename: 'Marea.docx',
      error: null,
    });

    expect(startDownload).toHaveBeenCalledWith('/files/e1.docx', 'Marea.docx');
  });

  it('can not be submitted twice while the file is being prepared', async () => {
    store.phase.set('exporting');
    await fixture.whenStable();

    expect(submit().disabled).toBe(true);
    expect(submit().textContent).toContain('Preparing your file');
    expect(radio('pdf').disabled).toBe(true);
  });

  it('says so when the file could not be prepared, and lets the user try again', async () => {
    store.phase.set('exportFailed');
    await fixture.whenStable();

    expect(el().querySelector('[role="alert"]')?.textContent).toContain(
      'We could not prepare your file',
    );
    expect(submit().disabled).toBe(false);
  });

  it('says why the file could not be prepared when the reason is known', async () => {
    store.failureReason.set('NOTHING_TO_EXPORT');
    store.phase.set('exportFailed');
    await fixture.whenStable();

    expect(el().querySelector('[role="alert"]')?.textContent).toContain('Nothing to export yet.');
  });

  it('goes back to the editor of the same poem on cancel', () => {
    const cancel = Array.from(el().querySelectorAll('a')).find((a) =>
      a.textContent?.includes('Cancel'),
    );

    expect(cancel?.getAttribute('href')).toBe('/poems/p7/editor');
  });
});
