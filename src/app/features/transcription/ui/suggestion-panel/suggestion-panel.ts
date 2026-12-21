import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { TranslocoDirective } from '@jsverse/transloco';

import { Button } from '../../../../shared/ui/button/button';
import { TextField } from '../../../../shared/ui/text-field/text-field';

/**
 * Explains an uncertain word in plain language and lets the user pick a reading, or write their
 * own when none of the suggestions is right. It sits beside the text, never over it.
 * Confidence numbers are never shown.
 */
@Component({
  selector: 'lyr-suggestion-panel',
  imports: [TranslocoDirective, ReactiveFormsModule, Button, TextField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './suggestion-panel.html',
  styleUrl: './suggestion-panel.scss',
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
