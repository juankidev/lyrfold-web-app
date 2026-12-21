import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';

import { API_CONFIG } from '../api/api-config';
import { AuthService } from './auth.service';
import { authInterceptor } from './auth.interceptor';

class FakeAuthService {
  enabled = true;
  token: string | null = 'jwt-123';
  expired = 0;
  async accessToken(): Promise<string | null> {
    return this.token;
  }
  sessionExpired(): void {
    this.expired++;
  }
}

function setup(configure: (auth: FakeAuthService) => void = () => undefined) {
  const auth = new FakeAuthService();
  configure(auth);
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(withInterceptors([authInterceptor])),
      provideHttpClientTesting(),
      { provide: API_CONFIG, useValue: { baseUrl: '/api/v1', useMock: !auth.enabled } },
      { provide: AuthService, useValue: auth },
    ],
  });
  return {
    auth,
    http: TestBed.inject(HttpClient),
    controller: TestBed.inject(HttpTestingController),
    router: TestBed.inject(Router),
  };
}

/** The interceptor waits for the token (a promise), so let it run before looking at requests. */
const settle = () => new Promise((resolve) => setTimeout(resolve));

describe('authInterceptor', () => {
  it('sends the token to the API', async () => {
    const { http, controller } = setup();

    http.get('/api/v1/poems').subscribe();
    await settle();

    const request = controller.expectOne('/api/v1/poems');
    expect(request.request.headers.get('Authorization')).toBe('Bearer jwt-123');
    request.flush([]);
  });

  it('keeps the token away from everything that is not the API', async () => {
    const { http, controller } = setup();

    http.get('/i18n/en.json').subscribe();
    http.get('/api/auth/get-session').subscribe();
    http.get('https://example.com/api/v1/poems').subscribe();
    await settle();

    for (const request of controller.match(() => true)) {
      expect(request.request.headers.has('Authorization')).toBe(false);
      request.flush({});
    }
  });

  it('sends nothing extra when nobody is signed in', async () => {
    const { http, controller } = setup((auth) => (auth.token = null));

    http.get('/api/v1/poems').subscribe();
    await settle();

    const request = controller.expectOne('/api/v1/poems');
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush([]);
  });

  it('does nothing with demo data', async () => {
    const { http, controller } = setup((auth) => (auth.enabled = false));

    http.get('/api/v1/poems').subscribe();
    await settle();

    const request = controller.expectOne('/api/v1/poems');
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush([]);
  });

  it('ends the session and goes to sign-in when the API refuses the token', async () => {
    const { auth, http, controller, router } = setup();
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    let failure: unknown;

    http.get('/api/v1/poems').subscribe({ error: (error) => (failure = error) });
    await settle();
    controller
      .expectOne('/api/v1/poems')
      .flush({ error: { code: 'UNAUTHENTICATED' } }, { status: 401, statusText: 'Unauthorized' });
    await settle();

    expect(auth.expired).toBe(1);
    expect(navigate).toHaveBeenCalledWith(['/sign-in'], expect.anything());
    expect(failure).toBeDefined(); // the caller still sees the error
  });

  it('leaves other failures alone', async () => {
    const { auth, http, controller, router } = setup();
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    http.get('/api/v1/poems/x').subscribe({ error: () => undefined });
    await settle();
    controller.expectOne('/api/v1/poems/x').flush({}, { status: 404, statusText: 'Not Found' });
    await settle();

    expect(auth.expired).toBe(0);
    expect(navigate).not.toHaveBeenCalled();
  });
});
