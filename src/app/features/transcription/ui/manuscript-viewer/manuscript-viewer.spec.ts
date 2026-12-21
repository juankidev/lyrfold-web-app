import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { beforeEach, describe, expect, it } from 'vitest';

import { ManuscriptPage } from '../../data/transcription.model';
import { ManuscriptViewer } from './manuscript-viewer';

const EN = {
  viewer: {
    page: 'Page {{number}}',
    pageAlt: 'Page {{number}} of the manuscript',
    pages: 'Pages',
    empty: 'Nothing yet',
    enlarge: 'View up close',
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

describe('ManuscriptViewer', () => {
  let fixture: ComponentFixture<ManuscriptViewer>;

  async function show(pages: ManuscriptPage[], activeId: string | null): Promise<void> {
    fixture.componentRef.setInput('pages', pages);
    fixture.componentRef.setInput('activeId', activeId);
    fixture.autoDetectChanges();
    await fixture.whenStable();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        ManuscriptViewer,
        TranslocoTestingModule.forRoot({
          langs: { en: { transcription: EN } },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
        }),
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(ManuscriptViewer);
  });

  const el = (): HTMLElement => fixture.nativeElement;
  const dialog = (): HTMLElement | null => el().querySelector('[role="dialog"]');
  const enlarge = (): HTMLButtonElement =>
    Array.from(el().querySelectorAll<HTMLButtonElement>('button.enlarge'))[0];

  it('opens the page up close from the button and from the photo itself', async () => {
    await show([page('a', 1)], 'a');
    expect(dialog()).toBeNull();

    enlarge().click();
    await fixture.whenStable();
    expect(dialog()).not.toBeNull();
  });

  it('opens from the photo too', async () => {
    await show([page('a', 1)], 'a');

    el().querySelector<HTMLButtonElement>('button.paper')!.click();
    await fixture.whenStable();

    expect(dialog()).not.toBeNull();
  });

  it('shows the active page, not another one, up close', async () => {
    await show([page('a', 1), page('b', 2)], 'b');

    enlarge().click();
    await fixture.whenStable();

    expect(dialog()?.getAttribute('aria-label')).toBe('Page 2, up close');
  });

  it('closes and returns focus to the photo it was opened from', async () => {
    await show([page('a', 1)], 'a');
    enlarge().click();
    await fixture.whenStable();

    Array.from(dialog()!.querySelectorAll('button'))
      .find((b) => b.textContent?.trim() === 'Close')!
      .click();
    await fixture.whenStable();

    expect(dialog()).toBeNull();
    expect(document.activeElement).toBe(el().querySelector('button.paper'));
  });

  it('offers nothing to enlarge when the page has no photo (demo data)', async () => {
    await show([page('a', 1, null)], 'a');

    expect(el().querySelector('button.enlarge')).toBeNull();
  });
});
