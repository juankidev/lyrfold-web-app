import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { beforeEach, describe, expect, it } from 'vitest';

import { EmptyLibrary } from './empty-library';

const EN = {
  poems: {
    emptyLibrary: { heading: 'Your first poem starts here', body: 'Add a photo.', cta: 'New poem' },
  },
};

describe('EmptyLibrary', () => {
  let root: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        EmptyLibrary,
        TranslocoTestingModule.forRoot({
          langs: { en: EN },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
        }),
      ],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture: ComponentFixture<EmptyLibrary> = TestBed.createComponent(EmptyLibrary);
    fixture.detectChanges();
    root = fixture.nativeElement;
  });

  it('invites the user to write the first poem with a second-level heading and body', () => {
    expect(root.querySelector('h2')?.textContent).toContain('Your first poem starts here');
    expect(root.querySelector('p')?.textContent).toContain('Add a photo.');
  });

  it('offers a real link to the new poem screen', () => {
    const link = root.querySelector('a');
    expect(link?.textContent?.trim()).toBe('New poem');
    expect(link?.getAttribute('href')).toBe('/poems/new');
    expect(link?.getAttribute('data-size')).toBe('large');
  });

  it('hides the illustration from assistive technology', () => {
    expect(root.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });
});
