import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { provideTranslocoMessageformat } from '@jsverse/transloco-messageformat';
import { beforeEach, describe, expect, it } from 'vitest';

import en from '../../i18n/en.json';
import es from '../../i18n/es.json';
import { SpellingPopover } from './spelling-popover';

describe('SpellingPopover', () => {
  let fixture: ComponentFixture<SpellingPopover>;
  let chosen: string[];
  let closed: boolean[];

  async function render(
    suggestions: readonly string[] | null,
    { takesFocus = false, lang = 'en' } = {},
  ): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [
        SpellingPopover,
        TranslocoTestingModule.forRoot({
          langs: { en: { transcription: en }, es: { transcription: es } },
          translocoConfig: { availableLangs: ['en', 'es'], defaultLang: lang },
        }),
      ],
      providers: [provideTranslocoMessageformat()], // ICU placeholders, like the app
    }).compileComponents();
    fixture = TestBed.createComponent(SpellingPopover);
    chosen = [];
    closed = [];
    fixture.componentInstance.chosen.subscribe((s) => chosen.push(s));
    fixture.componentInstance.closed.subscribe((restore) => closed.push(restore));
    fixture.componentRef.setInput('word', 'corazon');
    fixture.componentRef.setInput('suggestions', suggestions);
    fixture.componentRef.setInput('language', 'es');
    fixture.componentRef.setInput('takesFocus', takesFocus);
    document.body.appendChild(fixture.nativeElement);
    fixture.autoDetectChanges();
    await fixture.whenStable();
  }

  beforeEach(() => document.body.replaceChildren());

  const el = (): HTMLElement => fixture.nativeElement;
  const dialog = (): HTMLElement => el().querySelector<HTMLElement>('[role="dialog"]')!;
  const suggestion = (): HTMLButtonElement[] =>
    Array.from(el().querySelectorAll<HTMLButtonElement>('.suggestion'));
  const ignore = (): HTMLButtonElement => el().querySelector<HTMLButtonElement>('.ignore')!;
  const close = (): HTMLButtonElement => el().querySelector<HTMLButtonElement>('.close')!;

  it('names the word and offers the suggestions in their own language', async () => {
    await render(['corazón', 'coraza']);

    expect(dialog().getAttribute('aria-label')).toBe('Spelling: corazon');
    expect(suggestion().map((b) => b.textContent?.trim())).toEqual(['corazón', 'coraza']);
    expect(suggestion()[0].getAttribute('lang')).toBe('es');

    suggestion()[1].click();
    expect(chosen).toEqual(['coraza']);
  });

  it('says it is looking while there is no answer yet', async () => {
    await render(null);

    expect(el().textContent).toContain('Looking for suggestions…');
    expect(el().textContent).not.toContain('No suggestions');
  });

  it('says so when there are no suggestions', async () => {
    await render([]);

    expect(el().textContent).toContain('No suggestions for this word.');
    expect(suggestion()).toEqual([]);
  });

  it('offers to ignore the word, with or without suggestions, also while they are coming', async () => {
    await render(null);
    let ignored = 0;
    fixture.componentInstance.ignored.subscribe(() => ignored++);

    for (const suggestions of [null, [], ['coraz\u00f3n']]) {
      fixture.componentRef.setInput('suggestions', suggestions);
      await fixture.whenStable();
      expect(ignore().textContent?.trim()).toBe('Ignore word');
      ignore().click();
    }

    expect(ignored).toBe(3);
  });

  it('speaks the interface language, not the language of the poem', async () => {
    await render([], { lang: 'es' });

    expect(dialog().getAttribute('aria-label')).toBe('Ortografía: corazon');
    expect(el().textContent).toContain('No hay sugerencias para esta palabra.');
    expect(close().getAttribute('aria-label')).toBe('Cerrar');
    expect(ignore().textContent?.trim()).toBe('Omitir palabra');
  });

  it('does not take the focus from the text when opened with a pointer', async () => {
    await render(['corazón']);
    const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true });

    suggestion()[0].dispatchEvent(down);

    expect(dialog().contains(document.activeElement)).toBe(false);
    expect(down.defaultPrevented).toBe(true);
  });

  it('takes the focus when asked with the keyboard, also while the answer is coming', async () => {
    await render(null, { takesFocus: true });
    expect(document.activeElement).toBe(dialog());

    fixture.componentRef.setInput('suggestions', ['corazón']);
    await fixture.whenStable();

    expect(document.activeElement).toBe(suggestion()[0]);
  });

  it('closes with Escape or its button, asking to return to the text', async () => {
    await render(['corazón'], { takesFocus: true });

    dialog().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    close().click();

    expect(closed).toEqual([true, true]);
  });

  it('closes when the author goes elsewhere, without moving the focus', async () => {
    await render(['corazón'], { takesFocus: true });

    suggestion()[0].dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(closed).toEqual([]);

    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    const outside = document.body.appendChild(document.createElement('button'));
    outside.focus();

    expect(closed).toEqual([false, false]);
  });
});
