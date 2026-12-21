import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { API_CONFIG } from '../../../../core/api/api-config';
import { PoemSummaryDto } from '../poem.dto';
import { PoemClient } from './poem.client';

describe('PoemClient', () => {
  function setup() {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_CONFIG, useValue: { baseUrl: '/api/v1', useMock: false } },
        PoemClient,
      ],
    });
    return { client: TestBed.inject(PoemClient), http: TestBed.inject(HttpTestingController) };
  }

  it('lists poems from GET /poems and maps them to the frontend model', () => {
    const { client, http } = setup();
    const dto: PoemSummaryDto = {
      id: 'p1',
      title: 'Marea',
      status: 'draft',
      page_count: 2,
      cover_image_url: null,
      updated_at: '2026-10-25T08:00:00Z',
    };
    let result: unknown;

    client.list().subscribe((poems) => (result = poems));
    const req = http.expectOne('/api/v1/poems');
    expect(req.request.method).toBe('GET');
    req.flush([dto]);

    expect(result).toEqual([
      {
        id: 'p1',
        title: 'Marea',
        status: 'draft',
        pageCount: 2,
        thumbnailUrl: null,
        updatedAt: new Date('2026-10-25T08:00:00Z'),
      },
    ]);
    http.verify();
  });

  it('creates a poem with POST /poems and returns only what the flow needs', () => {
    const { client, http } = setup();
    let result: unknown;

    client.create('Marea').subscribe((poem) => (result = poem));
    const req = http.expectOne('/api/v1/poems');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ title: 'Marea' });
    req.flush({
      id: 'p9',
      title: 'Marea',
      status: 'draft',
      created_at: '2026-12-05T08:00:00Z',
      updated_at: '2026-12-05T08:00:00Z',
    });

    expect(result).toEqual({ id: 'p9' });
    http.verify();
  });

  it('gets one poem from GET /poems/{id}', () => {
    const { client, http } = setup();
    let result: unknown;

    client.get('p1').subscribe((poem) => (result = poem));
    const req = http.expectOne('/api/v1/poems/p1');
    expect(req.request.method).toBe('GET');
    req.flush({ id: 'p1', title: 'Marea', status: 'draft' });

    expect(result).toEqual({ id: 'p1', title: 'Marea' });
    http.verify();
  });

  it('archives with PATCH /poems/{id} and returns the status the poem has now', () => {
    const { client, http } = setup();
    let result: unknown;

    client.setStatus('p1', 'archived').subscribe((status) => (result = status));
    const req = http.expectOne('/api/v1/poems/p1');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ status: 'archived' });
    req.flush({
      id: 'p1',
      title: 'Marea',
      status: 'archived',
      created_at: '2026-10-25T08:00:00Z',
      updated_at: '2026-10-25T08:00:00Z',
    });

    expect(result).toBe('archived');
  });

  it('returns the status the server chose when a poem leaves the archive', () => {
    const { client, http } = setup();
    let result: unknown;

    client.setStatus('p1', 'draft').subscribe((status) => (result = status));
    http.expectOne('/api/v1/poems/p1').flush({
      id: 'p1',
      title: 'Marea',
      status: 'completed',
      created_at: '2026-10-25T08:00:00Z',
      updated_at: '2026-10-25T08:00:00Z',
    });

    expect(result).toBe('completed');
  });

  it('deletes with DELETE /poems/{id}', () => {
    const { client, http } = setup();
    let done = false;

    client.remove('p1').subscribe(() => (done = true));
    const req = http.expectOne('/api/v1/poems/p1');
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });

    expect(done).toBe(true);
  });
});
