import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';

import { Stanza } from '../data/transcription.model';

/** The transcription as a poem. Uncertain words are buttons; everything else is plain text. */
@Component({
  selector: 'lyr-transcribed-text',
  imports: [TranslocoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="poem" *transloco="let t; prefix: 'transcription'">
      @for (stanza of stanzas(); track $index) {
        <p class="stanza">
          @for (line of stanza; track $index) {
            <span class="line">
              <!-- No whitespace around tokens: the poem's spacing must come only from the text itself. -->
              @for (token of line; track $index) {
                @if (token.spanIndex === null) {
                  <span>{{ token.text }}</span>
                } @else {
                  <button type="button" class="word" [class.selected]="token.spanIndex === selected()" [attr.aria-pressed]="token.spanIndex === selected()" (click)="picked.emit(token.spanIndex)">{{ token.text }}<span class="visually-hidden"> ({{ t('text.uncertain') }})</span></button>
                }
              }
            </span>
          }
        </p>
      }
    </div>
  `,
  styles: `
    .poem {
      font: 400 20px/32px var(--font-poem);
      color: var(--color-text-primary);
    }
    .stanza {
      margin: 0 0 var(--space-24);
    }
    .line {
      display: block;
      white-space: pre-wrap;
    }
    .word {
      padding: 0 2px;
      border: 0;
      border-bottom: 2px solid var(--color-uncertain-underline);
      border-radius: var(--radius-sm);
      background: var(--color-uncertain-bg);
      color: inherit;
      font: inherit;
      cursor: pointer;
    }
    .word.selected {
      outline: 2px solid var(--color-accent-default);
      outline-offset: 1px;
    }
    .visually-hidden {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  `,
})
export class TranscribedText {
  readonly stanzas = input.required<readonly Stanza[]>();
  readonly selected = input<number | null>(null);
  /** Index of the uncertain word the user clicked. */
  readonly picked = output<number>();
}
