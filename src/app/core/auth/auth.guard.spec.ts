import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  provideRouter,
  Router,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import { describe, expect, it } from 'vitest';

import { AuthService, AuthStatus } from './auth.service';
import { requireGuest, requireSignedIn } from './auth.guard';

function setup(status: AuthStatus, enabled = true) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: AuthService, useValue: { enabled, status: signal(status) } },
    ],
  });
  return TestBed.inject(Router);
}

function run(guard: typeof requireSignedIn, url: string) {
  return TestBed.runInInjectionContext(() =>
    guard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot),
  );
}

describe('requireSignedIn', () => {
  it('lets a signed-in person through', () => {
    setup('signed-in');

    expect(run(requireSignedIn, '/poems/p1/editor')).toBe(true);
  });

  it('sends a stranger to sign-in and remembers where they were going', () => {
    const router = setup('signed-out');

    const result = run(requireSignedIn, '/poems/p1/editor') as UrlTree;

    expect(router.serializeUrl(result)).toBe('/sign-in?returnUrl=%2Fpoems%2Fp1%2Feditor');
  });

  it('does not remember the library: it is where everyone lands anyway', () => {
    const router = setup('signed-out');

    const result = run(requireSignedIn, '/') as UrlTree;

    expect(router.serializeUrl(result)).toBe('/sign-in');
  });

  it('lets everyone through with demo data', () => {
    setup('signed-out', false);

    expect(run(requireSignedIn, '/')).toBe(true);
  });
});

describe('requireGuest', () => {
  it('lets a stranger see the sign-in page', () => {
    setup('signed-out');

    expect(run(requireGuest, '/sign-in')).toBe(true);
  });

  it('sends someone who is already signed in to the library', () => {
    const router = setup('signed-in');

    const result = run(requireGuest, '/sign-in') as UrlTree;

    expect(router.serializeUrl(result)).toBe('/');
  });

  it('has no sign-in page with demo data', () => {
    const router = setup('signed-out', false);

    const result = run(requireGuest, '/sign-in') as UrlTree;

    expect(router.serializeUrl(result)).toBe('/');
  });
});
