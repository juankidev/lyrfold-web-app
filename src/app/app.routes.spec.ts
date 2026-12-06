import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { describe, expect, it } from 'vitest';

import { routes } from './app.routes';

/**
 * Two lazy features share the router. These tests resolve real URLs so a change to either
 * feature's paths cannot silently hide a screen (once, a second parent with an empty path
 * swallowed `/` and the library rendered nothing).
 */
describe('app routes', () => {
  async function activeComponent(url: string): Promise<string | undefined> {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
    const router = TestBed.inject(Router);
    await router.navigateByUrl(url);
    let route = router.routerState.snapshot.root;
    while (route.firstChild) route = route.firstChild;
    return route.component?.name;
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
});
