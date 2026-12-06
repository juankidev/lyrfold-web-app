import { ChangeDetectionStrategy, Component, computed, effect, input, linkedSignal, output } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { TranslocoDirective } from '@jsverse/transloco';

import { Button } from '../../../shared/ui/button/button';
import { TextField } from '../../../shared/ui/text-field/text-field';

/**
 * Explains an uncertain word in plain language and lets the user pick a reading, or write their
 * own when none of the suggestions is right. It sits beside the text, never over it.
 * Confidence numbers are never shown.
 */
@Component({
  selector: 'lyr-suggestion-panel',
  imports: [TranslocoDirective, ReactiveFormsModule, Button, TextField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="panel" aria-live="polite" *transloco="let t; prefix: 'transcription'">
      <h2 class="message">{{ t('suggestion.message') }}</h2>
      <p class="hint">{{ t('suggestion.hint') }}</p>

      <div class="readings" role="group" [attr.aria-label]="t('suggestion.readings')">
        @for (reading of alternatives(); track reading) {
          <button
            type="button"
            class="reading"
            [attr.aria-pressed]="reading === choice()"
            (click)="pick(reading)"
          >
            {{ reading }}
          </button>
        }
      </div>

      <lyr-text-field
        class="own"
        [formControl]="own"
        [label]="t('suggestion.own')"
        [placeholder]="t('suggestion.ownPlaceholder')"
        (keydown.enter)="accept()"
      />

      <div class="actions">
        <button lyrButton variant="primary" type="button" [disabled]="!reading()" (click)="accept()">
          {{ t('suggestion.accept') }}
        </button>
        <button lyrButton variant="ghost" type="button" (click)="kept.emit()">
          {{ t('suggestion.keep') }}
        </button>
      </div>
    </section>
  `,
  styles: `
    .panel {
      display: flex;
      flex-direction: column;
      gap: var(--space-12);
      padding: var(--space-16);
      border: 1px solid var(--color-border-subtle);
      border-radius: var(--radius-lg);
      background: var(--color-bg-surface);
      box-shadow: 0 4px 16px rgb(41 40 36 / 10%);
    }
    .message {
      margin: 0;
      font: 500 14px/1.5 var(--font-ui);
    }
    .hint {
      margin: 0;
      color: var(--color-text-secondary);
      font-size: 14px;
    }
    .own {
      display: block;
    }
    .readings,
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-8);
    }
    .reading {
      padding: var(--space-8) var(--space-16);
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-full);
      background: var(--color-bg-surface);
      color: var(--color-text-primary);
      font: 500 14px/1.5 var(--font-ui);
      cursor: pointer;
    }
    .reading[aria-pressed='true'] {
      border-color: var(--color-accent-default);
      background: var(--color-accent-default);
      color: var(--color-text-on-accent);
    }
  `,
})
export class SuggestionPanel {
  readonly word = input.required<string>();
  readonly alternatives = input.required<readonly string[]>();

  /** The reading currently picked. Resets to the first alternative whenever the word changes. */
  protected readonly choice = linkedSignal<readonly string[], string | null>({
    source: this.alternatives,
    computation: (alternatives) => alternatives[0] ?? null,
  });

  /** The user's own reading, for when none of the suggestions matches the handwriting. */
  protected readonly own = new FormControl('', { nonNullable: true });
  private readonly ownText = toSignal(this.own.valueChanges, { initialValue: '' });

  /** What Accept would apply: the user's own reading wins over a picked suggestion. */
  protected readonly reading = computed(() => this.ownText().trim() || this.choice());

  readonly accepted = output<string>();
  readonly kept = output<void>();

  constructor() {
    // A new word starts clean: no leftover text from the previous one.
    effect(() => {
      this.word();
      this.own.setValue('');
    });
    // Writing a reading takes the highlight off the suggestions.
    this.own.valueChanges.subscribe((text) => {
      if (text.trim()) this.choice.set(null);
    });
  }

  protected pick(reading: string): void {
    this.own.setValue('');
    this.choice.set(reading);
  }

  protected accept(): void {
    const reading = this.reading();
    if (reading) this.accepted.emit(reading);
  }
}
