import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { beforeEach, describe, expect, it } from 'vitest';

import { buildStanzas } from '../../data/transcription-text/transcription-text';
import { TranscribedText } from './transcribed-text';

const CONTENT =
  'y el silencio me nombró.\ny yo, apenas, un cántaro.\n\nSi vuelves, que sea de noche';

function spanOf(word: string) {
  const start = CONTENT.indexOf(word);
  return { start, end: start + word.length, alternatives: ['x'] };
}

describe('TranscribedText', () => {
  let fixture: ComponentFixture<TranscribedText>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        TranscribedText,
        TranslocoTestingModule.forRoot({
          langs: { en: { transcription: { text: { uncertain: 'uncertain word' } } } },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
        }),
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(TranscribedText);
    fixture.componentRef.setInput(
      'stanzas',
      buildStanzas(CONTENT, [spanOf('nombró'), spanOf('cántaro')]),
    );
    fixture.detectChanges();
  });

  /** Visible text of a line, without the screen-reader-only hint. */
  function lineText(line: Element): string {
    const clone = line.cloneNode(true) as Element;
    clone.querySelectorAll('.visually-hidden').forEach((el) => el.remove());
    return clone.textContent ?? '';
  }

  it('renders the poem exactly as written, with no extra spaces around highlighted words', () => {
    const lines = Array.from<Element>(fixture.nativeElement.querySelectorAll('.line')).map(
      lineText,
    );

    expect(lines).toEqual([
      'y el silencio me nombró.',
      'y yo, apenas, un cántaro.',
      'Si vuelves, que sea de noche',
    ]);
  });

  it('renders uncertain words as buttons that tell assistive tech they are uncertain', () => {
    const words: HTMLButtonElement[] = Array.from(fixture.nativeElement.querySelectorAll('.word'));

    expect(words).toHaveLength(2);
    expect(words[0].textContent).toContain('uncertain word');
  });

  it('emits the index of the picked word', () => {
    const picked: number[] = [];
    fixture.componentInstance.picked.subscribe((i) => picked.push(i));

    fixture.nativeElement.querySelectorAll('.word')[1].click();

    expect(picked).toEqual([1]);
  });
});
