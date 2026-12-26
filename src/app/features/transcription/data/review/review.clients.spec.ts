import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { API_CONFIG } from '../../../../core/api/api-config';
import { ManuscriptPagesClient, ReviewPoemClient, TranscriptionClient } from './review.clients';
import { TranscriptionDto } from '../transcription.dto';

function version(n: number, content: string): TranscriptionDto {
  return {
    id: `t${n}`,
    poem_id: 'p1',
    version_number: n,
    status: 'draft',
    source: 'ai',
    content,
    uncertain_spans: [{ start: 0, end: 2, alternatives: ['Mi'] }],
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
  };
}

function setup() {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: API_CONFIG, useValue: { baseUrl: '/api/v1', useMock: false } },
      TranscriptionClient,
      ManuscriptPagesClient,
      ReviewPoemClient,
    ],
  });
  return { http: TestBed.inject(HttpTestingController) };
}

describe('TranscriptionClient', () => {
  it('returns the newest version of the poem', () => {
    const { http } = setup();
    let result: unknown;

    TestBed.inject(TranscriptionClient)
      .latest('p1')
      .subscribe((t) => (result = t));
    http
      .expectOne('/api/v1/poems/p1/transcriptions')
      .flush([version(1, 'old'), version(3, 'newest'), version(2, 'mid')]);

    expect(result).toMatchObject({ id: 't3', versionNumber: 3, content: 'newest' });
    expect((result as { uncertainSpans: unknown[] }).uncertainSpans).toEqual([
      { start: 0, end: 2, alternatives: ['Mi'] },
    ]);
  });

  it('returns null when the poem has no transcription yet', () => {
    const { http } = setup();
    let result: unknown = 'unset';

    TestBed.inject(TranscriptionClient)
      .latest('p1')
      .subscribe((t) => (result = t));
    http.expectOne('/api/v1/poems/p1/transcriptions').flush([]);

    expect(result).toBeNull();
  });

  it('lists every version, newest first', () => {
    const { http } = setup();
    let ids: string[] = [];

    TestBed.inject(TranscriptionClient)
      .list('p1')
      .subscribe((versions) => (ids = versions.map((v) => v.id)));
    http
      .expectOne('/api/v1/poems/p1/transcriptions')
      .flush([version(1, 'a'), version(3, 'c'), version(2, 'b')]);

    expect(ids).toEqual(['t3', 't2', 't1']);
  });

  it('keeps when each version was created', () => {
    const { http } = setup();
    let created: string | undefined;

    TestBed.inject(TranscriptionClient)
      .latest('p1')
      .subscribe((t) => (created = t?.createdAt));
    http.expectOne('/api/v1/poems/p1/transcriptions').flush([version(1, 'a')]);

    expect(created).toBe('2026-12-01T00:00:00Z');
  });

  it('finalizes with POST', () => {
    const { http } = setup();
    let status: string | undefined;

    TestBed.inject(TranscriptionClient)
      .finalize('t3')
      .subscribe((t) => (status = t.status));
    const req = http.expectOne('/api/v1/transcriptions/t3/finalize');

    expect(req.request.method).toBe('POST');
    req.flush({ ...version(3, 'x'), status: 'final' });
    expect(status).toBe('final');
  });

  it('starts a typed poem with an empty POST, and maps the version the API answers with', () => {
    const { http } = setup();
    let result: unknown;

    TestBed.inject(TranscriptionClient)
      .startManual('p1')
      .subscribe((t) => (result = t));
    const req = http.expectOne('/api/v1/poems/p1/transcriptions');

    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBeNull();
    req.flush(
      { ...version(1, ''), source: 'manual', uncertain_spans: [] },
      { status: 201, statusText: 'Created' },
    );
    expect(result).toMatchObject({
      id: 't1',
      versionNumber: 1,
      source: 'manual',
      status: 'draft',
      content: '',
    });
  });

  it('accepts the 200 the API gives when the poem already has a version', () => {
    const { http } = setup();
    let id: string | undefined;

    TestBed.inject(TranscriptionClient)
      .startManual('p1')
      .subscribe((t) => (id = t.id));
    http
      .expectOne('/api/v1/poems/p1/transcriptions')
      .flush(version(4, 'kept'), { status: 200, statusText: 'OK' });

    expect(id).toBe('t4');
  });

  it('saves with PATCH and sends only what changed', () => {
    const { http } = setup();

    TestBed.inject(TranscriptionClient).save('t3', { content: 'edited' }).subscribe();
    const req = http.expectOne('/api/v1/transcriptions/t3');

    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ content: 'edited' });
    req.flush(version(3, 'edited'));
  });

  it('sends the text and its formatting together when both are given', () => {
    const { http } = setup();

    TestBed.inject(TranscriptionClient)
      .save('t3', { content: 'edited', formatSpans: [{ start: 0, end: 4, type: 'italic' }] })
      .subscribe();
    const req = http.expectOne('/api/v1/transcriptions/t3');

    expect(req.request.body).toEqual({
      content: 'edited',
      format_spans: [{ start: 0, end: 4, type: 'italic' }],
    });
    req.flush(version(3, 'edited'));
  });

  it('sends the offsets as code points: an emoji before the span counts once, not twice', () => {
    const { http } = setup();

    TestBed.inject(TranscriptionClient)
      .save('t3', { content: '😀 hola', formatSpans: [{ start: 3, end: 7, type: 'bold' }] })
      .subscribe();
    const req = http.expectOne('/api/v1/transcriptions/t3');

    expect(req.request.body).toEqual({
      content: '😀 hola',
      format_spans: [{ start: 2, end: 6, type: 'bold' }],
    });
    req.flush(version(3, '😀 hola'));
  });

  it('sends an empty list to clear the formatting, and nothing to keep it', () => {
    const { http } = setup();

    TestBed.inject(TranscriptionClient).save('t3', { content: 'a', formatSpans: [] }).subscribe();
    const cleared = http.expectOne('/api/v1/transcriptions/t3');
    expect(cleared.request.body).toEqual({ content: 'a', format_spans: [] });
    cleared.flush(version(3, 'a'));

    TestBed.inject(TranscriptionClient).save('t3', { content: 'a' }).subscribe();
    const kept = http.expectOne('/api/v1/transcriptions/t3');
    expect('format_spans' in kept.request.body).toBe(false);
    kept.flush(version(3, 'a'));
  });

  it('reads the offsets from the API as code points and turns them into editor offsets', () => {
    const { http } = setup();
    let spans: unknown;

    TestBed.inject(TranscriptionClient)
      .latest('p1')
      .subscribe((t) => (spans = t?.formatSpans));
    http
      .expectOne('/api/v1/poems/p1/transcriptions')
      .flush([{ ...version(1, '😀 hola'), format_spans: [{ start: 2, end: 6, type: 'bold' }] }]);

    expect(spans).toEqual([{ start: 3, end: 7, type: 'bold' }]);
  });

  it('maps the formatting spans of a version, and none when the API sends none', () => {
    const { http } = setup();
    const results: unknown[] = [];

    TestBed.inject(TranscriptionClient)
      .list('p1')
      .subscribe((versions) => results.push(...versions.map((v) => v.formatSpans)));
    http
      .expectOne('/api/v1/poems/p1/transcriptions')
      .flush([
        { ...version(2, 'abc'), format_spans: [{ start: 1, end: 3, type: 'bold' }] },
        version(1, 'abc'),
      ]);

    expect(results).toEqual([[{ start: 1, end: 3, type: 'bold' }], []]);
  });
});

describe('ManuscriptPagesClient', () => {
  it('lists pages ordered by page number', () => {
    const { http } = setup();
    let ids: string[] = [];

    TestBed.inject(ManuscriptPagesClient)
      .list('p1')
      .subscribe((pages) => (ids = pages.map((p) => p.id)));
    http.expectOne('/api/v1/poems/p1/pages').flush([
      { id: 'b', poem_id: 'p1', page_number: 2, original_image_url: null, created_at: '' },
      { id: 'a', poem_id: 'p1', page_number: 1, original_image_url: 'x.jpg', created_at: '' },
    ]);

    expect(ids).toEqual(['a', 'b']);
  });
});

describe('ReviewPoemClient', () => {
  it('maps the poem used by the header', () => {
    const { http } = setup();
    let result: unknown;

    TestBed.inject(ReviewPoemClient)
      .get('p1')
      .subscribe((p) => (result = p));
    http.expectOne('/api/v1/poems/p1').flush({ id: 'p1', title: 'Marea', status: 'in_review' });

    expect(result).toEqual({ id: 'p1', title: 'Marea', status: 'in_review', language: null });
  });

  it('changes only what it is told to, with PATCH', () => {
    const { http } = setup();
    let result: unknown;

    TestBed.inject(ReviewPoemClient)
      .update('p1', { title: 'Mar adentro' })
      .subscribe((p) => (result = p));
    const req = http.expectOne('/api/v1/poems/p1');
    req.flush({ id: 'p1', title: 'Mar adentro', status: 'in_review', language: 'es' });

    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ title: 'Mar adentro' });
    expect(result).toEqual({
      id: 'p1',
      title: 'Mar adentro',
      status: 'in_review',
      language: 'es',
    });
  });
});
