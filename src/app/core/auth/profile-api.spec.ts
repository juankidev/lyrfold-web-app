import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { API_CONFIG } from '../api/api-config';
import { ProfileApi } from './profile-api';

describe('ProfileApi', () => {
  function setup() {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_CONFIG, useValue: { baseUrl: '/api/v1', useMock: false } },
      ],
    });
    return { api: TestBed.inject(ProfileApi), http: TestBed.inject(HttpTestingController) };
  }

  it('reads the avatar link from GET /me', () => {
    const { api, http } = setup();
    let url: string | null | undefined;

    api.avatarUrl().subscribe((value) => (url = value));
    const req = http.expectOne('/api/v1/me');
    req.flush({ avatar_url: 'https://files.example/a.png?sig=1' });

    expect(req.request.method).toBe('GET');
    expect(url).toBe('https://files.example/a.png?sig=1');
  });

  it('reads null when the person has no avatar', () => {
    const { api, http } = setup();
    let url: string | null | undefined;

    api.avatarUrl().subscribe((value) => (url = value));
    http.expectOne('/api/v1/me').flush({ avatar_url: null });

    expect(url).toBeNull();
  });

  it('uploads the image as multipart field "image" with PUT /me/avatar', () => {
    const { api, http } = setup();
    const image = new File(['x'], 'me.png', { type: 'image/png' });
    let url: string | undefined;

    api.uploadAvatar(image).subscribe((value) => (url = value));
    const req = http.expectOne('/api/v1/me/avatar');
    req.flush({ avatar_url: 'https://files.example/new.png' });

    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toBeInstanceOf(FormData);
    expect((req.request.body as FormData).get('image')).toBe(image);
    expect(url).toBe('https://files.example/new.png');
  });

  it('removes the avatar with DELETE /me/avatar', () => {
    const { api, http } = setup();
    let done = false;

    api.removeAvatar().subscribe(() => (done = true));
    const req = http.expectOne('/api/v1/me/avatar');
    req.flush(null, { status: 204, statusText: 'No Content' });

    expect(req.request.method).toBe('DELETE');
    expect(done).toBe(true);
  });
});
