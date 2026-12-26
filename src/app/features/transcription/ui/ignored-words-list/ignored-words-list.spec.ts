import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { provideTranslocoMessageformat } from '@jsverse/transloco-messageformat';
import { beforeEach, describe, expect, it } from 'vitest';

import en from '../../i18n/en.json';
import es from '../../i18n/es.json';
import { IgnoredWord } from '../../data/transcription.model';
import { IgnoredWordsList } from './ignored-words-list';

const WORDS: readonly IgnoredWord[] = [
  { id: 'w1', word: 'brumario' },
  { id: 'w2', word: 'lyrfold' },
];

describe('IgnoredWordsList', () => {
  let fixture: ComponentFixture<IgnoredWordsList>;
  let removed: string[];

  async function render(words: readonly IgnoredWord[], lang = 'en'): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [
        IgnoredWordsList,
        TranslocoTestingModule.forRoot({
          langs: { en: { transcription: en }, es: { transcription: es } },
          translocoConfig: { availableLangs: ['en', 'es'], defaultLang: lang },
        }),
      ],
      providers: [provideTranslocoMessageformat()],
    }).compileComponents();
    fixture = TestBed.createComponent(IgnoredWordsList);
    removed = [];
    fixture.componentInstance.removed.subscribe((word) => removed.push(word));
    fixture.componentRef.setInput('words', words);
    document.body.appendChild(fixture.nativeElement);
    fixture.autoDetectChanges();
    await fixture.whenStable();
  }

  beforeEach(() => document.body.replaceChildren());

  const el = (): HTMLElement => fixture.nativeElement;
  const buttons = (): HTMLButtonElement[] => Array.from(el().querySelectorAll('button'));
  const update = async (words: readonly IgnoredWord[]) => {
    fixture.componentRef.setInput('words', words);
    await fixture.whenStable();
  };

  it('lists the words, each with a button that says which word it recovers', async () => {
    await render(WORDS);

    expect(Array.from(el().querySelectorAll('.word'), (w) => w.textContent?.trim())).toEqual([
      'brumario',
      'lyrfold',
    ]);
    expect(buttons().map((b) => b.getAttribute('aria-label'))).toEqual([
      'Stop ignoring “brumario”',
      'Stop ignoring “lyrfold”',
    ]);
    expect(buttons()[0].type).toBe('button');

    buttons()[1].click();
    expect(removed).toEqual(['lyrfold']);
  });

  it('speaks Spanish in a Spanish interface', async () => {
    await render(WORDS, 'es');

    expect(buttons()[0].textContent?.trim()).toBe('Quitar');
    expect(buttons()[0].getAttribute('aria-label')).toBe('Dejar de omitir «brumario»');
  });

  it('says where ignored words appear when there are none', async () => {
    await render([]);

    expect(el().textContent).toContain('Words you ignore appear here.');
    expect(buttons()).toEqual([]);
  });

  it('keeps the keyboard in the list after a word leaves it', async () => {
    await render(WORDS);
    buttons()[0].focus();
    buttons()[0].click();

    await update([WORDS[1]]);
    expect(document.activeElement).toBe(buttons()[0]);

    buttons()[0].click();
    await update([]);
    expect(document.activeElement).toBe(el().querySelector('.ignored'));
  });
});
