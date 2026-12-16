import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { beforeEach, describe, expect, it } from 'vitest';

import { ManuscriptPage } from '../../data/transcription.model';
import { PageThumbnails } from './page-thumbnails';

const EN = {
  viewer: {
    page: 'Page {{number}}',
    pageAlt: 'Page {{number}} of the manuscript',
    pages: 'Pages',
    enlargePage: 'View page {{number}} up close',
    closeUpTitle: 'Page {{number}}, up close',
    zoomTools: 'Zoom',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    fit: 'Fit',
    close: 'Close',
    canvas: 'Canvas',
    tip: 'Tip',
  },
};

const page = (id: string, n: number, imageUrl: string | null = `/${id}.jpg`): ManuscriptPage => ({
  id,
  pageNumber: n,
  imageUrl,
  rotation: 0,
  crop: null,
});

describe('PageThumbnails', () => {
  let fixture: ComponentFixture<PageThumbnails>;

  async function show(pages: ManuscriptPage[]): Promise<void> {
    fixture.componentRef.setInput('pages', pages);
    fixture.autoDetectChanges();
    await fixture.whenStable();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        PageThumbnails,
        TranslocoTestingModule.forRoot({
          langs: { en: { transcription: EN } },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
        }),
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(PageThumbnails);
  });

  const el = (): HTMLElement => fixture.nativeElement;
  const dialog = (): HTMLElement | null => el().querySelector('[role="dialog"]');
  const thumbs = (): HTMLButtonElement[] => Array.from(el().querySelectorAll('button.zoomable'));

  it('opens the page that was clicked up close', async () => {
    await show([page('a', 1), page('b', 2)]);
    expect(dialog()).toBeNull();

    thumbs()[1].click();
    await fixture.whenStable();

    expect(dialog()?.getAttribute('aria-label')).toBe('Page 2, up close');
  });

  it('names each thumbnail button after its page', async () => {
    await show([page('a', 1), page('b', 2)]);

    expect(thumbs().map((b) => b.getAttribute('aria-label'))).toEqual([
      'View page 1 up close',
      'View page 2 up close',
    ]);
  });

  it('closes and returns focus to the thumbnail it was opened from', async () => {
    await show([page('a', 1), page('b', 2)]);
    thumbs()[1].click();
    await fixture.whenStable();

    Array.from(dialog()!.querySelectorAll('button'))
      .find((b) => b.textContent?.trim() === 'Close')!
      .click();
    await fixture.whenStable();

    expect(dialog()).toBeNull();
    expect(document.activeElement).toBe(thumbs()[1]);
  });

  it('renders nothing for a poem without pages (written from scratch)', async () => {
    await show([]);

    expect(el().querySelector('ul')).toBeNull();
    expect(thumbs()).toHaveLength(0);
  });

  it('offers nothing to open when a page has no photo (demo data)', async () => {
    await show([page('a', 1, null)]);

    expect(thumbs()).toHaveLength(0);
    expect(el().textContent).toContain('Page 1');
  });
});
