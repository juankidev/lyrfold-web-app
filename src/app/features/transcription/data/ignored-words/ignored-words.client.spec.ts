import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { API_CONFIG } from '../../../../core/api/api-config';
import { IgnoredWordsClient } from './ignored-words.client';

function setup() {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: API_CONFIG, useValue: { baseUrl: '/api/v1', useMock: false } },
      IgnoredWordsClient,
    ],
  });
  return {
    client: TestBed.inject(IgnoredWordsClient),
    http: TestBed.inject(HttpTestingController),
  };
}

describe('IgnoredWordsClient', () => {
  it('lists the words the author ignores', () => {
    const { client, http } = setup();
    let result: unknown;

    client.list().subscribe((words) => (result = words));
    const request = http.expectOne('/api/v1/me/ignored-words');
    request.flush([{ id: 'w1', word: 'lyrfold' }]);

    expect(request.request.method).toBe('GET');
    expect(result).toEqual([{ id: 'w1', word: 'lyrfold' }]);
  });

  it('sends a new word in the body, never in the address', () => {
    const { client, http } = setup();
    let result: unknown;

    client.add('lyrfold').subscribe((word) => (result = word));
    const request = http.expectOne('/api/v1/me/ignored-words');
    request.flush({ id: 'w1', word: 'lyrfold' });

    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ word: 'lyrfold' });
    expect(result).toEqual({ id: 'w1', word: 'lyrfold' });
  });

  it('removes a word by its id', () => {
    const { client, http } = setup();
    let done = false;

    client.remove('w1').subscribe(() => (done = true));
    const request = http.expectOne('/api/v1/me/ignored-words/w1');
    request.flush(null, { status: 204, statusText: 'No Content' });

    expect(request.request.method).toBe('DELETE');
    expect(done).toBe(true);
  });
});
