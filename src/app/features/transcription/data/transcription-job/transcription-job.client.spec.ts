import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { API_CONFIG } from '../../../../core/api/api-config';
import { TranscriptionJobClient } from './transcription-job.client';

describe('TranscriptionJobClient', () => {
  function setup() {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_CONFIG, useValue: { baseUrl: '/api/v1', useMock: false } },
        TranscriptionJobClient,
      ],
    });
    return {
      client: TestBed.inject(TranscriptionJobClient),
      http: TestBed.inject(HttpTestingController),
    };
  }

  it('starts a job for a page and maps it', () => {
    const { client, http } = setup();
    let result: unknown;

    client.start('pg1').subscribe((job) => (result = job));
    const req = http.expectOne('/api/v1/pages/pg1/transcription-jobs');
    expect(req.request.method).toBe('POST');
    req.flush({ id: 'j1', page_id: 'pg1', status: 'queued', error: null, attempts: 0 });

    expect(result).toEqual({ id: 'j1', pageId: 'pg1', status: 'queued', error: null, attempts: 0 });
    http.verify();
  });

  it('reads the current state of a job', () => {
    const { client, http } = setup();
    let status = '';

    client.get('j1').subscribe((job) => (status = job.status));
    const req = http.expectOne('/api/v1/transcription-jobs/j1');
    expect(req.request.method).toBe('GET');
    req.flush({ id: 'j1', page_id: 'pg1', status: 'processing', error: null, attempts: 3 });

    expect(status).toBe('processing');
    http.verify();
  });
});
