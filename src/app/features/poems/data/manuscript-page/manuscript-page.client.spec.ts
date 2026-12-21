import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { API_CONFIG } from '../../../../core/api/api-config';
import { ManuscriptPageClient } from './manuscript-page.client';

const dto = (id: string, n: number) => ({
  id,
  poem_id: 'p1',
  page_number: n,
  original_image_url: `/${id}.jpg`,
  created_at: '2026-12-05T00:00:00Z',
  rotation: 0,
});

describe('ManuscriptPageClient', () => {
  function setup() {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_CONFIG, useValue: { baseUrl: '/api/v1', useMock: false } },
        ManuscriptPageClient,
      ],
    });
    return {
      client: TestBed.inject(ManuscriptPageClient),
      http: TestBed.inject(HttpTestingController),
    };
  }

  it('moves a page to a position with PATCH', () => {
    const { client, http } = setup();
    let position = 0;

    client.move('a', 2).subscribe((page) => (position = page.pageNumber));
    const req = http.expectOne('/api/v1/pages/a');

    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ page_number: 2 });
    req.flush(dto('a', 2));
    expect(position).toBe(2);
  });

  it('deletes a page with DELETE', () => {
    const { client, http } = setup();
    let done = false;

    client.remove('a').subscribe(() => (done = true));
    const req = http.expectOne('/api/v1/pages/a');

    expect(req.request.method).toBe('DELETE');
    req.flush(null);
    expect(done).toBe(true);
  });

  it('lists the pages of a poem in page order', () => {
    const { client, http } = setup();
    let result: number[] = [];

    client.list('p1').subscribe((pages) => (result = pages.map((p) => p.pageNumber)));
    http.expectOne('/api/v1/poems/p1/pages').flush([dto('b', 2), dto('a', 1)]);

    expect(result).toEqual([1, 2]);
    http.verify();
  });

  it('uploads a photo as multipart form data', () => {
    const { client, http } = setup();
    const file = new File(['x'], 'page.png', { type: 'image/png' });
    let id = '';

    client.add('p1', file).subscribe((page) => (id = page.id));
    const req = http.expectOne('/api/v1/poems/p1/pages');

    expect(req.request.method).toBe('POST');
    expect((req.request.body as FormData).get('image')).toBe(file);
    req.flush(dto('new', 3));
    expect(id).toBe('new');
    http.verify();
  });

  it('asks to replace a page when retaking, instead of overwriting its photo', () => {
    const { client, http } = setup();
    const file = new File(['x'], 'again.png', { type: 'image/png' });

    client.add('p1', file, 'a').subscribe();
    const req = http.expectOne('/api/v1/poems/p1/pages');

    expect(req.request.method).toBe('POST');
    expect((req.request.body as FormData).get('image')).toBe(file);
    expect((req.request.body as FormData).get('replaces')).toBe('a');
    req.flush(dto('b', 1));
    http.verify();
  });

  it('does not send a replaces field for a plain upload', () => {
    const { client, http } = setup();

    client.add('p1', new File(['x'], 'one.png', { type: 'image/png' })).subscribe();
    const req = http.expectOne('/api/v1/poems/p1/pages');

    expect((req.request.body as FormData).has('replaces')).toBe(false);
    req.flush(dto('b', 2));
    http.verify();
  });

  it('saves a rotation without touching the photo', () => {
    const { client, http } = setup();

    client.rotate('a', 90).subscribe();
    const req = http.expectOne('/api/v1/pages/a');

    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ rotation: 90 });
    req.flush({ ...dto('a', 1), rotation: 90 });
    http.verify();
  });
});
