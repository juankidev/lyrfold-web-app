import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter, Router } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ProcessingPage } from './processing.page';
import { FailureReason, ProcessingPhase, ProcessingStore } from './processing.store';

const EN = {
  transcription: {
    processing: {
      eyebrow: 'Transcribing',
      heading: 'Reading your handwriting',
      lead: 'Wide lead',
      leadNarrow: 'Narrow lead',
      progress: 'Transcription progress',
      retrying: 'The service is busy. We keep trying.',
      steps: {
        saved: 'Photo saved safely',
        reading: 'Reading your handwriting',
        preparing: 'Preparing your review',
      },
      back: 'Back to library',
      notFound: 'Not found',
      noPages: { heading: 'No pages yet', lead: 'Add a photo first.', action: 'Add a manuscript' },
      failed: {
        heading: 'We could not read it',
        retry: 'Try again',
        addPhoto: 'Add another photo',
        reasons: {
          generic: 'It is safe.',
          NO_TEXT_FOUND: 'No handwriting found.',
          QUEUE_UNAVAILABLE: 'Try in a moment.',
        },
      },
    },
  },
};

/** Stands in for the store: the page only reads its signals and calls its methods. */
class FakeStore {
  readonly phase = signal<ProcessingPhase>('reading');
  readonly progress = signal(0.5);
  readonly retrying = signal(false);
  readonly failureReason = signal<FailureReason>('generic');
  onDone: () => void = () => undefined;
  load = vi.fn((_id: string, onDone: () => void) => (this.onDone = onDone));
  retry = vi.fn();
}

describe('ProcessingPage', () => {
  let fixture: ComponentFixture<ProcessingPage>;
  let store: FakeStore;
  let navigate: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        ProcessingPage,
        TranslocoTestingModule.forRoot({
          langs: { en: EN },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
        }),
      ],
      providers: [provideRouter([]), { provide: ProcessingStore, useClass: FakeStore }],
    }).compileComponents();
    store = TestBed.inject(ProcessingStore) as unknown as FakeStore;
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(ProcessingPage);
    fixture.componentRef.setInput('id', 'p7');
    fixture.autoDetectChanges();
    await fixture.whenStable();
  });

  const el = (): HTMLElement => fixture.nativeElement;
  async function show(phase: ProcessingPhase): Promise<void> {
    store.phase.set(phase);
    await fixture.whenStable();
  }

  it('starts the work for the poem in the route', () => {
    expect(store.load).toHaveBeenCalledWith('p7', expect.any(Function));
  });

  it('goes to the review of the same poem when the work is done', () => {
    store.onDone();

    expect(navigate).toHaveBeenCalledWith(['/poems', 'p7', 'review']);
  });

  it('says the service is busy only while a page is being read again', async () => {
    expect(el().textContent).not.toContain('The service is busy');

    store.retrying.set(true);
    await fixture.whenStable();

    expect(el().querySelector('[role="status"].retrying')?.textContent).toContain(
      'We keep trying.',
    );
  });

  it('shows the progress, and which step is current', () => {
    expect(el().querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')).toBe('50');
    expect(el().querySelector('[aria-current="step"]')?.textContent).toContain(
      'Reading your handwriting',
    );
  });

  it('moves the current step to preparing the review', async () => {
    await show('preparing');

    expect(el().querySelector('[aria-current="step"]')?.textContent).toContain(
      'Preparing your review',
    );
  });

  it('lets the user leave while it works', () => {
    const back = Array.from(el().querySelectorAll('a')).find((a) =>
      a.textContent?.includes('Back to library'),
    );

    expect(back?.getAttribute('href')).toBe('/');
  });

  it('says why reading failed, using the translated reason', async () => {
    store.failureReason.set('QUEUE_UNAVAILABLE');
    await show('failed');

    expect(el().querySelector('[role="alert"]')?.textContent).toContain('Try in a moment.');
  });

  it('offers to add another photo only when a new photo can fix it', async () => {
    const addPhoto = () =>
      Array.from(el().querySelectorAll('a')).find((a) =>
        a.textContent?.includes('Add another photo'),
      );

    store.failureReason.set('NO_TEXT_FOUND');
    await show('failed');
    expect(addPhoto()?.getAttribute('href')).toBe('/poems/p7/manuscript');

    store.failureReason.set('QUEUE_UNAVAILABLE');
    await show('failed');
    expect(addPhoto()).toBeUndefined();
  });

  it('offers to try again when reading failed', async () => {
    await show('failed');

    expect(el().querySelector('[role="alert"]')?.textContent).toContain('We could not read it');
    Array.from(el().querySelectorAll('button'))
      .find((b) => b.textContent?.includes('Try again'))
      ?.click();
    expect(store.retry).toHaveBeenCalled();
  });

  it('sends the user to add pages when the poem has none', async () => {
    await show('noPages');

    const add = Array.from(el().querySelectorAll('a')).find((a) =>
      a.textContent?.includes('Add a manuscript'),
    );
    expect(add?.getAttribute('href')).toBe('/poems/p7/manuscript');
  });
});
