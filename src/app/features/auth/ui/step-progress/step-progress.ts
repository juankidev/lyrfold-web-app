import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * "Step 1 of 2": one bar per step (filled up to the current one) and the step's text. The text
 * carries the meaning; the bars are decoration.
 */
@Component({
  selector: 'lyr-step-progress',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './step-progress.html',
  styleUrl: './step-progress.scss',
})
export class StepProgress {
  /** Which step the person is on, from 1. */
  readonly current = input.required<number>();
  readonly total = input.required<number>();
  /** Already-translated text, like "Step 1 of 2". */
  readonly label = input.required<string>();

  protected readonly bars = computed(() =>
    Array.from({ length: this.total() }, (_, i) => ({
      number: i + 1,
      reached: i + 1 <= this.current(),
    })),
  );
}
