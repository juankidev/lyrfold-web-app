import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { beforeEach, describe, expect, it } from 'vitest';

import { SuggestionPanel } from './suggestion-panel';

const EN = {
  suggestion: {
    message: 'Not sure',
    hint: 'Pick one',
    readings: 'Readings',
    own: 'Another reading',
    ownPlaceholder: 'Type it',
    accept: 'Accept',
    keep: 'Keep as written',
  },
};

describe('SuggestionPanel', () => {
  let fixture: ComponentFixture<SuggestionPanel>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        SuggestionPanel,
        TranslocoTestingModule.forRoot({
          langs: { en: { transcription: EN } },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
        }),
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(SuggestionPanel);
    fixture.componentRef.setInput('word', 'nombró');
    fixture.componentRef.setInput('alternatives', ['nombre', 'hombre', 'sombra']);
    fixture.detectChanges();
  });

  const readings = (): HTMLButtonElement[] =>
    Array.from(fixture.nativeElement.querySelectorAll('.reading'));
  const action = (label: string): HTMLButtonElement =>
    Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('.actions button')).find(
      (b) => b.textContent?.trim() === label,
    )!;

  it('preselects the first alternative', () => {
    expect(readings().map((b) => b.getAttribute('aria-pressed'))).toEqual([
      'true',
      'false',
      'false',
    ]);
  });

  it('accepts the picked reading', () => {
    const accepted: string[] = [];
    fixture.componentInstance.accepted.subscribe((r) => accepted.push(r));

    readings()[2].click();
    fixture.detectChanges();
    action('Accept').click();

    expect(accepted).toEqual(['sombra']);
  });

  it('keeps the word as written', () => {
    let kept = 0;
    fixture.componentInstance.kept.subscribe(() => kept++);

    action('Keep as written').click();

    expect(kept).toBe(1);
  });

  const own = (): HTMLInputElement => fixture.nativeElement.querySelector('input[type="text"]');
  const type = (text: string): void => {
    own().value = text;
    own().dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };

  it('accepts a reading the user wrote when no suggestion is right', () => {
    const accepted: string[] = [];
    fixture.componentInstance.accepted.subscribe((r) => accepted.push(r));

    type('  alumbra ');
    action('Accept').click();

    expect(accepted).toEqual(['alumbra']);
  });

  it('takes the highlight off the suggestions while the user writes their own', () => {
    type('alumbra');

    expect(readings().map((b) => b.getAttribute('aria-pressed'))).toEqual([
      'false',
      'false',
      'false',
    ]);
  });

  it('clears the written reading when a suggestion is picked', () => {
    type('alumbra');

    readings()[1].click();
    fixture.detectChanges();

    expect(own().value).toBe('');
    expect(readings()[1].getAttribute('aria-pressed')).toBe('true');
  });

  it('accepts with Enter from the text field', () => {
    const accepted: string[] = [];
    fixture.componentInstance.accepted.subscribe((r) => accepted.push(r));

    type('alumbra');
    own().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));

    expect(accepted).toEqual(['alumbra']);
  });

  it('can not accept with nothing picked and nothing written', () => {
    fixture.componentRef.setInput('alternatives', []);
    fixture.detectChanges();

    expect(action('Accept').disabled).toBe(true);
    type('alumbra');
    expect(action('Accept').disabled).toBe(false);
  });

  it('forgets what was written when the word changes', () => {
    type('alumbra');

    fixture.componentRef.setInput('word', 'otra');
    fixture.componentRef.setInput('alternatives', ['otro']);
    fixture.detectChanges();

    expect(own().value).toBe('');
  });

  it('goes back to the first alternative when the word changes', () => {
    readings()[1].click();
    fixture.detectChanges();

    fixture.componentRef.setInput('alternatives', ['cántara', 'cantor']);
    fixture.detectChanges();

    expect(readings().map((b) => b.getAttribute('aria-pressed'))).toEqual(['true', 'false']);
  });
});
