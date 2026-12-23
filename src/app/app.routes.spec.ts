import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { describe, expect, it } from 'vitest';

import { routes } from './app.routes';
import { AuthService, AuthStatus } from './core/auth/auth.service';

/**
 * Lazy features share the router. These tests resolve real URLs so a change to any feature's
 * paths cannot silently hide a screen (once, a second parent with an empty path swallowed `/`
 * and the library rendered nothing).
 */
describe('app routes', () => {
  async function open(
    url: string,
    { enabled = false, status = 'signed-in' as AuthStatus } = {},
  ): Promise<{ component: string | undefined; url: string }> {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        { provide: AuthService, useValue: { enabled, status: signal(status) } },
      ],
    });
    const router = TestBed.inject(Router);
    await router.navigateByUrl(url);
    let route = router.routerState.snapshot.root;
    while (route.firstChild) route = route.firstChild;
    return { component: route.component?.name, url: router.url };
  }

  async function activeComponent(url: string): Promise<string | undefined> {
    return (await open(url)).component;
  }

  it.each([
    ['/', 'PoemsLibraryPage'],
    ['/poems/new', 'CreatePoemPage'],
    ['/poems/p1/manuscript', 'ManuscriptCapturePage'],
    ['/poems/p1/processing', 'ProcessingPage'],
    ['/poems/p1/review', 'ReviewPage'],
    ['/poems/p1/editor', 'EditorPage'],
    ['/poems/p1/export', 'ExportPage'],
  ])('%s opens %s', async (url, name) => {
    // The test bundler may prefix class names with an underscore.
    expect(await activeComponent(url)).toMatch(new RegExp(`^_?${name}$`));
  });

  describe('with sign-in enabled', () => {
    const signedOut = { enabled: true, status: 'signed-out' as AuthStatus };
    const signedIn = { enabled: true, status: 'signed-in' as AuthStatus };

    it.each([
      ['/sign-in', 'SignInPage'],
      ['/sign-up', 'SignUpPage'],
    ])('%s opens %s for a stranger', async (url, name) => {
      const result = await open(url, signedOut);

      expect(result.component).toMatch(new RegExp(`^_?${name}$`));
    });

    it.each(['/', '/poems/new', '/poems/p1/manuscript', '/poems/p1/editor'])(
      'sends a stranger from %s to sign-in and remembers the way back',
      async (url) => {
        const result = await open(url, signedOut);

        expect(result.component).toMatch(/^_?SignInPage$/);
        expect(result.url).toBe(
          url === '/' ? '/sign-in' : `/sign-in?returnUrl=${encodeURIComponent(url)}`,
        );
      },
    );

    it.each(['/sign-in', '/sign-up'])(
      'sends someone signed in from %s to the library',
      async (url) => {
        const result = await open(url, signedIn);

        expect(result.component).toMatch(/^_?PoemsLibraryPage$/);
        expect(result.url).toBe('/');
      },
    );

    it('sends a stranger from the welcome step to sign-in, without a way back to it', async () => {
      const result = await open('/welcome', signedOut);

      expect(result.component).toMatch(/^_?SignInPage$/);
      expect(result.url).toBe('/sign-in');
    });

    it('opens the welcome step for someone signed in, keeping the return address', async () => {
      const result = await open('/welcome?returnUrl=%2Fpoems%2Fnew', signedIn);

      expect(result.component).toMatch(/^_?WelcomePage$/);
      expect(result.url).toBe('/welcome?returnUrl=%2Fpoems%2Fnew');
    });

    it('sends a stranger from the profile page to sign-in and remembers the way back', async () => {
      const result = await open('/profile', signedOut);

      expect(result.component).toMatch(/^_?SignInPage$/);
      expect(result.url).toBe('/sign-in?returnUrl=%2Fprofile');
    });

    it('opens the profile page for someone signed in', async () => {
      const result = await open('/profile', signedIn);

      expect(result.component).toMatch(/^_?EditProfilePage$/);
      expect(result.url).toBe('/profile');
    });

    it('lets someone signed in reach the editor', async () => {
      expect((await open('/poems/p1/editor', signedIn)).component).toMatch(/^_?EditorPage$/);
    });
  });

  it('opens the profile page with demo data, which explains there is nothing to edit', async () => {
    expect((await open('/profile')).component).toMatch(/^_?EditProfilePage$/);
  });

  it('has no sign-in pages with demo data', async () => {
    expect((await open('/sign-in')).component).toMatch(/^_?PoemsLibraryPage$/);
  });
});
