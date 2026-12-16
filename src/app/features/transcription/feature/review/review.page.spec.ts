import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ReviewPage } from './review.page';
import { ReviewStatus, ReviewStore } from './review.store';

/** Stands in for the store: this spec only checks where the page sends the user. */
class FakeStore {
  readonly status = signal<ReviewStatus>('loading');
  load = vi.fn();
}

describe('ReviewPage', () => {
  let store: FakeStore;
  let navigate: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        ReviewPage,
        TranslocoTestingModule.forRoot({
          langs: { en: { transcription: { review: { loading: 'Loading' } } } },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
        }),
      ],
      providers: [provideRouter([]), { provide: ReviewStore, useClass: FakeStore }],
    }).compileComponents();
    store = TestBed.inject(ReviewStore) as unknown as FakeStore;
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  });

  async function open() {
    const fixture = TestBed.createComponent(ReviewPage);
    fixture.componentRef.setInput('id', 'p7');
    fixture.autoDetectChanges();
    await fixture.whenStable();
    return fixture;
  }

  it('replaces itself with the editor when the poem is written from scratch', async () => {
    store.status.set('typed');
    await open();

    expect(navigate).toHaveBeenCalledWith(['/poems', 'p7', 'editor'], { replaceUrl: true });
  });

  it('stays on the review while the poem is loading or has something to review', async () => {
    const fixture = await open();
    store.status.set('empty');
    await fixture.whenStable();

    expect(navigate).not.toHaveBeenCalled();
  });
});
