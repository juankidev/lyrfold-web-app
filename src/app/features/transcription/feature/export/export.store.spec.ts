import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ExportClient } from '../../data/export/export.client';
import { ManuscriptPagesClient, ReviewPoemClient } from '../../data/review/review.clients';
import {
  ExportRequest,
  ManuscriptPage,
  PoemExport,
  ReviewPoem,
} from '../../data/transcription.model';
import { ExportStore, POLL_MS } from './export.store';

const POEM: ReviewPoem = { id: 'p1', title: 'Marea', status: 'completed', language: null };
const REQUEST: ExportRequest = { format: 'docx', includeOriginalPages: true, language: 'es' };
const pending = (): PoemExport => ({
  id: 'e1',
  status: 'pending',
  downloadUrl: null,
  filename: null,
  error: null,
});
const ready = (): PoemExport => ({
  id: 'e1',
  status: 'ready',
  downloadUrl: '/files/e1.docx',
  filename: 'Marea.docx',
  error: null,
});
const failed = (): PoemExport => ({
  id: 'e1',
  status: 'failed',
  downloadUrl: null,
  filename: null,
  error: 'EXPORT_FAILED',
});

interface Fakes {
  poem?: () => Observable<ReviewPoem>;
  create?: () => Observable<PoemExport>;
  get?: () => Observable<PoemExport>;
  pages?: () => Observable<ManuscriptPage[]>;
}

const PAGE: ManuscriptPage = { id: 'a', pageNumber: 1, imageUrl: null, rotation: 0, crop: null };

function setup(fakes: Fakes = {}) {
  const create = vi.fn(fakes.create ?? (() => of(pending())));
  const get = vi.fn(fakes.get ?? (() => of(ready())));
  TestBed.configureTestingModule({
    providers: [
      ExportStore,
      { provide: ReviewPoemClient, useValue: { get: fakes.poem ?? (() => of(POEM)) } },
      { provide: ManuscriptPagesClient, useValue: { list: fakes.pages ?? (() => of([PAGE])) } },
      { provide: ExportClient, useValue: { create, get } },
    ],
  });
  const store = TestBed.inject(ExportStore);
  store.load('p1');
  return { store, create, get };
}

describe('ExportStore', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('loads the poem to export', () => {
    const { store } = setup();

    expect(store.phase()).toBe('ready');
    expect(store.poem()?.title).toBe('Marea');
  });

  it('knows whether the poem has pages to include', () => {
    expect(setup().store.hasPages()).toBe(true);
    TestBed.resetTestingModule();
    expect(setup({ pages: () => of([]) }).store.hasPages()).toBe(false);
  });

  it('reports a failed load when the pages can not be read', () => {
    const { store } = setup({
      pages: () => throwError(() => new HttpErrorResponse({ status: 500 })),
    });

    expect(store.phase()).toBe('failed');
  });

  it('reports a poem that does not exist, and a failed load', () => {
    expect(
      setup({ poem: () => throwError(() => new HttpErrorResponse({ status: 404 })) }).store.phase(),
    ).toBe('notFound');
    TestBed.resetTestingModule();
    expect(
      setup({ poem: () => throwError(() => new HttpErrorResponse({ status: 500 })) }).store.phase(),
    ).toBe('failed');
  });

  it('asks for the document with the chosen options, waits, and hands it over when ready', () => {
    const { store, create } = setup();
    const onReady = vi.fn();

    store.download(REQUEST, onReady);
    expect(store.phase()).toBe('exporting');
    expect(create).toHaveBeenCalledWith('p1', REQUEST);
    expect(onReady).not.toHaveBeenCalled();

    vi.advanceTimersByTime(POLL_MS);

    expect(onReady).toHaveBeenCalledWith(ready());
    expect(store.phase()).toBe('ready');
  });

  it('keeps asking while the document is pending', () => {
    let calls = 0;
    const { store, get } = setup({ get: () => of(++calls < 3 ? pending() : ready()) });
    const onReady = vi.fn();

    store.download(REQUEST, onReady);
    vi.advanceTimersByTime(POLL_MS * 2);
    expect(onReady).not.toHaveBeenCalled();

    vi.advanceTimersByTime(POLL_MS);

    expect(get).toHaveBeenCalledTimes(3);
    expect(onReady).toHaveBeenCalledTimes(1);
  });

  it('does not wait when the document is already ready', () => {
    const { store, get } = setup({ create: () => of(ready()) });
    const onReady = vi.fn();

    store.download(REQUEST, onReady);

    expect(onReady).toHaveBeenCalledTimes(1);
    expect(get).not.toHaveBeenCalled();
  });

  it('reports a document that could not be prepared, and allows trying again', () => {
    let answer = failed();
    const { store } = setup({ get: () => of(answer) });
    const onReady = vi.fn();

    store.download(REQUEST, onReady);
    vi.advanceTimersByTime(POLL_MS);
    expect(store.phase()).toBe('exportFailed');
    expect(onReady).not.toHaveBeenCalled();

    answer = ready();
    store.download(REQUEST, onReady);
    vi.advanceTimersByTime(POLL_MS);

    expect(store.phase()).toBe('ready');
    expect(onReady).toHaveBeenCalledTimes(1);
  });

  it('explains why the document failed, from the API error code', () => {
    const nothing = new HttpErrorResponse({
      status: 409,
      error: { error: { code: 'NOTHING_TO_EXPORT' } },
    });
    const { store } = setup({ create: () => throwError(() => nothing) });

    store.download(REQUEST, vi.fn());

    expect(store.failureReason()).toBe('NOTHING_TO_EXPORT');
  });

  it('explains a failed export from the code stored on it', () => {
    const { store } = setup({ get: () => of(failed()) });

    store.download(REQUEST, vi.fn());
    vi.advanceTimersByTime(POLL_MS);

    expect(store.failureReason()).toBe('EXPORT_FAILED');
  });

  it('is generic when the failure has no known code', () => {
    const unknown = new HttpErrorResponse({ status: 500 });
    const { store } = setup({ create: () => throwError(() => unknown) });

    store.download(REQUEST, vi.fn());

    expect(store.failureReason()).toBe('generic');
  });

  it('reports a request that fails', () => {
    const { store } = setup({
      create: () => throwError(() => new HttpErrorResponse({ status: 500 })),
    });

    store.download(REQUEST, vi.fn());

    expect(store.phase()).toBe('exportFailed');
  });

  it('ignores a second request while one is running', () => {
    const { store, create } = setup();

    store.download(REQUEST, vi.fn());
    store.download(REQUEST, vi.fn());

    expect(create).toHaveBeenCalledTimes(1);
  });
});
