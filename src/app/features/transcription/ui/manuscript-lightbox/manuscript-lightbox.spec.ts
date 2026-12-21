import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { beforeEach, describe, expect, it } from 'vitest';

import { ManuscriptPage } from '../../data/transcription.model';
import { CLOSE_UP, MAX_ZOOM, MIN_ZOOM, ManuscriptLightbox, ZOOM_STEP } from './manuscript-lightbox';

const EN = {
  viewer: {
    pageAlt: 'Page {{number}} of the manuscript',
    closeUpTitle: 'Page {{number}}, up close',
    zoomTools: 'Zoom',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    fit: 'Fit to screen',
    close: 'Close',
    canvas: 'Canvas',
    tip: 'Tip',
  },
};

const PAGE: ManuscriptPage = {
  id: 'p1',
  pageNumber: 2,
  imageUrl: '/photo.jpg',
  rotation: 0,
  crop: null,
};

describe('ManuscriptLightbox', () => {
  let fixture: ComponentFixture<ManuscriptLightbox>;
  let closed: number;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        ManuscriptLightbox,
        TranslocoTestingModule.forRoot({
          langs: { en: { transcription: EN } },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
        }),
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(ManuscriptLightbox);
    fixture.componentRef.setInput('page', PAGE);
    closed = 0;
    fixture.componentInstance.closed.subscribe(() => closed++);
    fixture.autoDetectChanges();
    await fixture.whenStable();
  });

  const el = (): HTMLElement => fixture.nativeElement;
  const dialog = (): HTMLElement => el().querySelector('[role="dialog"]')!;
  const button = (label: string): HTMLButtonElement =>
    el().querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`) ??
    Array.from(el().querySelectorAll('button')).find((b) => b.textContent?.trim() === label)!;
  const level = (): string => el().querySelector('.level')!.textContent!.trim();
  const press = (key: string, extra: KeyboardEventInit = {}): void => {
    dialog().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...extra }));
  };

  it('is a labelled modal dialog showing the page', () => {
    expect(dialog().getAttribute('aria-modal')).toBe('true');
    expect(dialog().getAttribute('aria-label')).toBe('Page 2, up close');
    expect(el().querySelector('img')?.getAttribute('src')).toBe('/photo.jpg');
  });

  it('starts with the whole page in view and puts focus on a safe button', () => {
    expect(level()).toBe('100%');
    expect(document.activeElement).toBe(button('Close'));
  });

  it('zooms in and out in steps, and stops at the limits', () => {
    button('Zoom in').click();
    fixture.detectChanges();
    expect(level()).toBe(`${(MIN_ZOOM + ZOOM_STEP) * 100}%`);

    for (let i = 0; i < 20; i++) button('Zoom in').click();
    fixture.detectChanges();
    expect(level()).toBe(`${MAX_ZOOM * 100}%`);
    expect(button('Zoom in').disabled).toBe(true);

    for (let i = 0; i < 20; i++) button('Zoom out').click();
    fixture.detectChanges();
    expect(level()).toBe('100%');
    expect(button('Zoom out').disabled).toBe(true);
  });

  it('can only be fitted back to the screen when zoomed', () => {
    expect(button('Fit to screen').disabled).toBe(true);

    button('Zoom in').click();
    fixture.detectChanges();
    button('Fit to screen').click();
    fixture.detectChanges();

    expect(level()).toBe('100%');
  });

  it('zooms with the keyboard: + - and 0', () => {
    press('+');
    press('+');
    fixture.detectChanges();
    expect(level()).toBe(`${(MIN_ZOOM + 2 * ZOOM_STEP) * 100}%`);

    press('-');
    fixture.detectChanges();
    expect(level()).toBe(`${(MIN_ZOOM + ZOOM_STEP) * 100}%`);

    press('0');
    fixture.detectChanges();
    expect(level()).toBe('100%');
  });

  it('jumps close up on a double click, and back on another', () => {
    const canvas = el().querySelector('.canvas')!;

    canvas.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    fixture.detectChanges();
    expect(level()).toBe(`${CLOSE_UP * 100}%`);

    canvas.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    fixture.detectChanges();
    expect(level()).toBe('100%');
  });

  it('closes with the button, with Escape and on the backdrop, but not when clicking inside', () => {
    button('Close').click();
    expect(closed).toBe(1);

    press('Escape');
    expect(closed).toBe(2);

    el().querySelector<HTMLElement>('.backdrop')!.click();
    expect(closed).toBe(3);

    dialog().click();
    expect(closed).toBe(3);
  });

  it('keeps Tab inside the dialog', () => {
    const buttons = Array.from(
      dialog().querySelectorAll<HTMLElement>('button:not(:disabled), [tabindex]'),
    );
    buttons[buttons.length - 1].focus();

    press('Tab');

    expect(document.activeElement).toBe(buttons[0]);
  });
});
