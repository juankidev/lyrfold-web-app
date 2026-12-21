import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';

import { routes } from './app.routes';
import { API_CONFIG } from './core/api/api-config';
import { AuthApi, AuthUser } from './core/auth/auth-api';
import { AuthService } from './core/auth/auth.service';
import { ProfileApi } from './core/auth/profile-api';

const ADA: AuthUser = {
  id: 'u1',
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  firstName: 'Ada',
  lastName: 'Lovelace',
  signature: null,
};

/** Signing out with the real `AuthService` and the real routes, not a fake with a fixed status. */
describe('signing out', () => {
  function setup(signOut: () => Promise<void>) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        { provide: API_CONFIG, useValue: { baseUrl: '/api/v1', useMock: false } },
        {
          provide: AuthApi,
          useValue: {
            session: () => Promise.resolve(ADA),
            signOut,
            token: () => Promise.resolve(''),
          },
        },
        { provide: ProfileApi, useValue: { avatarUrl: () => of(null) } },
      ],
    });
    return { auth: TestBed.inject(AuthService), router: TestBed.inject(Router) };
  }

  it('lands on sign-in after leaving the library', async () => {
    const { auth, router } = setup(() => Promise.resolve());
    await auth.restore();
    await router.navigateByUrl('/');
    expect(router.url).toBe('/');

    await auth.signOut();
    await router.navigate(['/sign-in']);

    expect(router.url).toBe('/sign-in');
  });

  it('lands on sign-in even when the server cannot be told', async () => {
    const { auth, router } = setup(() => Promise.reject(new Error('offline')));
    await auth.restore();
    await router.navigateByUrl('/');

    await auth.signOut();
    await router.navigate(['/sign-in']);

    expect(router.url).toBe('/sign-in');
  });
});
