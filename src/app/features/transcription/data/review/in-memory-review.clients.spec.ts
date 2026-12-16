import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { API_CONFIG } from '../../../../core/api/api-config';
import { InMemoryTranscriptionClient } from './in-memory-review.clients';

describe('InMemoryTranscriptionClient.startManual', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), { provide: API_CONFIG, useValue: { baseUrl: '/api/v1', useMock: true } }],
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

    expect(created).toMatchObject({ poemId: 'new-poem', versionNumber: 1, source: 'manual', status: 'draft', content: '' });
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
});
