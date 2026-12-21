import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { NEVER, Observable, of, throwError } from 'rxjs';
import { describe, expect, it } from 'vitest';

import { PoemClient } from '../../data/poem/poem.client';
import { PoemSummary } from '../../data/poem.model';
import { PoemsLibraryPage } from './poems-library.page';
import { PoemsLibraryStore } from './poems-library.store';

const EN = {
  poems: {
    library: {
      title: 'Your poems',
      count: '{{count}} poems',
      inReview: '{{count}} in review',
      search: { label: 'Search poems', placeholder: 'Search poems' },
      filters: { label: 'Filter by status', all: 'All poems' },
      loading: 'Loading…',
      error: 'Could not load.',
      retry: 'Try again',
      noResults: 'No poems match your search.',
    },
    emptyLibrary: { heading: 'Your first poem starts here', body: 'Body', cta: 'New poem' },
    status: {
      draft: 'Draft',
      in_review: 'In review',
      completed: 'Completed',
      archived: 'Archived',
    },
    card: { meta: 'meta', untitled: 'Untitled' },
  },
};

const MAREA: PoemSummary = {
  id: '1',
  title: 'Marea',
  status: 'draft',
  pageCount: 1,
  thumbnailUrl: null,
  updatedAt: new Date('2026-11-01'),
};

async function show(list: Observable<PoemSummary[]>): Promise<ComponentFixture<PoemsLibraryPage>> {
  await TestBed.configureTestingModule({
    imports: [
      PoemsLibraryPage,
      TranslocoTestingModule.forRoot({
        langs: { en: EN },
        translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
      }),
    ],
    providers: [
      provideRouter([]),
      PoemsLibraryStore,
      { provide: PoemClient, useValue: { list: () => list } },
    ],
  }).compileComponents();
  const fixture = TestBed.createComponent(PoemsLibraryPage);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture;
}

function has(fixture: ComponentFixture<unknown>, selector: string): boolean {
  return fixture.nativeElement.querySelector(selector) !== null;
}

describe('PoemsLibraryPage', () => {
  it('shows the first-poem empty state, without search or filters, when there are no poems', async () => {
    const fixture = await show(of([]));

    expect(has(fixture, 'lyr-empty-library')).toBe(true);
    expect(has(fixture, 'lyr-search-field')).toBe(false);
    expect(has(fixture, 'lyr-filter-chips')).toBe(false);
    expect(fixture.nativeElement.querySelector('h1').textContent).toContain('Your poems');
  });

  it('shows the poems, search and filters (not the empty state) when there are poems', async () => {
    const fixture = await show(of([MAREA]));

    expect(has(fixture, 'lyr-empty-library')).toBe(false);
    expect(has(fixture, 'lyr-search-field')).toBe(true);
    expect(has(fixture, 'lyr-filter-chips')).toBe(true);
    expect(has(fixture, 'lyr-poem-card')).toBe(true);
  });

  it('keeps the "no results" message, and the search, when a search matches nothing', async () => {
    const fixture = await show(of([MAREA]));
    TestBed.inject(PoemsLibraryStore).setQuery('zzz');
    fixture.detectChanges();

    expect(has(fixture, 'lyr-empty-library')).toBe(false);
    expect(has(fixture, 'lyr-search-field')).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('No poems match your search.');
  });

  it('shows no empty state while loading', async () => {
    const fixture = await show(NEVER);

    expect(has(fixture, 'lyr-empty-library')).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Loading…');
  });

  it('shows no empty state when loading failed', async () => {
    const fixture = await show(throwError(() => new Error('boom')));

    expect(has(fixture, 'lyr-empty-library')).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Could not load.');
  });
});
