import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { API_CONFIG } from '../../../../core/api/api-config';
import { InMemoryReviewPoemClient, InMemoryTranscriptionClient } from './in-memory-review.clients';

const API = { provide: API_CONFIG, useValue: { baseUrl: '/api/v1', useMock: true } };

describe('InMemoryTranscriptionClient.startManual', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), API],
    });
  });
  afterEach(() => vi.useRealTimers());

  function client(): InMemoryTranscriptionClient {
    return TestBed.runInInjectionContext(() => new InMemoryTranscriptionClient());
  }

  async function resolve<T>(result: Promise<T>): Promise<T> {
    await vi.advanceTimersByTimeAsync(500);
    return result;
  }

  it('creates the first version as an empty manual draft, and lists it afterwards', async () => {
    const api = client();

    const created = await resolve(firstValueFrom(api.startManual('new-poem')));

    expect(created).toMatchObject({
      poemId: 'new-poem',
      versionNumber: 1,
      source: 'manual',
      status: 'draft',
      content: '',
    });
    const listed = await resolve(firstValueFrom(api.list('new-poem')));
    expect(listed.map((v) => v.id)).toEqual([created.id]);
  });

  it('is idempotent: a second call returns the same version instead of creating another', async () => {
    const api = client();

    const first = await resolve(firstValueFrom(api.startManual('new-poem')));
    const second = await resolve(firstValueFrom(api.startManual('new-poem')));

    expect(second.id).toBe(first.id);
    expect(await resolve(firstValueFrom(api.list('new-poem')))).toHaveLength(1);
  });

  it('returns the newest existing version of a poem that already has a text', async () => {
    const api = client();

    const result = await resolve(firstValueFrom(api.startManual('p1')));

    expect(result.source).toBe('ai');
  });

  it('keeps editing a typed version in place, without creating a new one', async () => {
    const api = client();
    const created = await resolve(firstValueFrom(api.startManual('new-poem')));

    const saved = await resolve(firstValueFrom(api.save(created.id, { content: 'Primer verso' })));

    expect(saved).toMatchObject({ id: created.id, content: 'Primer verso', source: 'manual' });
    expect(await resolve(firstValueFrom(api.list('new-poem')))).toHaveLength(1);
  });

  it('starts without formatting, stores the spans it is sent and returns them when listed', async () => {
    const api = client();
    const created = await resolve(firstValueFrom(api.startManual('new-poem')));
    expect(created.formatSpans).toEqual([]);

    await resolve(
      firstValueFrom(
        api.save(created.id, {
          content: 'Primer verso',
          formatSpans: [{ start: 0, end: 6, type: 'italic' }],
        }),
      ),
    );

    const [listed] = await resolve(firstValueFrom(api.list('new-poem')));
    expect(listed.formatSpans).toEqual([{ start: 0, end: 6, type: 'italic' }]);
  });

  it('keeps the formatting when a save sends only the text, like the review screen does', async () => {
    const api = client();
    const created = await resolve(firstValueFrom(api.startManual('new-poem')));
    await resolve(
      firstValueFrom(
        api.save(created.id, { content: 'abc', formatSpans: [{ start: 0, end: 3, type: 'bold' }] }),
      ),
    );

    const saved = await resolve(firstValueFrom(api.save(created.id, { content: 'abc!' })));

    expect(saved.formatSpans).toEqual([{ start: 0, end: 3, type: 'bold' }]);
  });

  it('can clear the formatting by sending an empty list', async () => {
    const api = client();
    const created = await resolve(firstValueFrom(api.startManual('new-poem')));
    await resolve(
      firstValueFrom(
        api.save(created.id, { content: 'abc', formatSpans: [{ start: 0, end: 3, type: 'bold' }] }),
      ),
    );

    const saved = await resolve(
      firstValueFrom(api.save(created.id, { content: 'abc', formatSpans: [] })),
    );

    expect(saved.formatSpans).toEqual([]);
  });

  it('treats a formatting-only change as a change, so a reading by the AI becomes a new mixed version', async () => {
    const api = client();

    const [seed] = await resolve(firstValueFrom(api.list('p1')));
    const next = await resolve(
      firstValueFrom(
        api.save(seed.id, {
          content: seed.content,
          formatSpans: [{ start: 0, end: 2, type: 'underline' }],
        }),
      ),
    );

    expect(next).toMatchObject({
      versionNumber: 2,
      source: 'mixed',
      formatSpans: [{ start: 0, end: 2, type: 'underline' }],
    });
  });
});

describe('InMemoryReviewPoemClient', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), API] });
  });
  afterEach(() => vi.useRealTimers());

  it('has no spelling language until one is chosen, then remembers it', async () => {
    const api = TestBed.runInInjectionContext(() => new InMemoryReviewPoemClient());
    const resolve = async <T>(result: Promise<T>): Promise<T> => {
      await vi.advanceTimersByTimeAsync(500);
      return result;
    };

    expect((await resolve(firstValueFrom(api.get('p1')))).language).toBeNull();
    await resolve(firstValueFrom(api.update('p1', { language: 'en' })));

    expect((await resolve(firstValueFrom(api.get('p1')))).language).toBe('en');
  });
});
