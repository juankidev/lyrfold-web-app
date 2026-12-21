import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { API_CONFIG } from '../../../../core/api/api-config';
import { ExportClient } from './export.client';

function setup() {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: API_CONFIG, useValue: { baseUrl: '/api/v1', useMock: false } },
      ExportClient,
    ],
  });
  return { http: TestBed.inject(HttpTestingController), client: TestBed.inject(ExportClient) };
}

describe('ExportClient', () => {
  it('asks for an export with the chosen options and maps the answer', () => {
    const { http, client } = setup();
    let result: unknown;

    client
      .create('p1', { format: 'pdf', includeOriginalPages: false, language: 'es' })
      .subscribe((e) => (result = e));
    const req = http.expectOne('/api/v1/poems/p1/exports');
    req.flush({
      id: 'e1',
      poem_id: 'p1',
      format: 'pdf',
      status: 'pending',
      download_url: null,
      filename: null,
      error: null,
    });

    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      format: 'pdf',
      include_original_pages: false,
      language: 'es',
    });
    expect(result).toEqual({
      id: 'e1',
      status: 'pending',
      downloadUrl: null,
      filename: null,
      error: null,
    });
  });

  it('reads the state of an export, with its download address when ready', () => {
    const { http, client } = setup();
    let result: unknown;

    client.get('e1').subscribe((e) => (result = e));
    http.expectOne('/api/v1/exports/e1').flush({
      id: 'e1',
      poem_id: 'p1',
      format: 'docx',
      status: 'ready',
      download_url: '/files/e1.docx',
      filename: 'Marea.docx',
      error: null,
    });

    expect(result).toEqual({
      id: 'e1',
      status: 'ready',
      downloadUrl: '/files/e1.docx',
      filename: 'Marea.docx',
      error: null,
    });
  });
});
