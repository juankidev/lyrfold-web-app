import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Thin determinate bar. `value` is a fraction from 0 to 1; anything outside is clamped. */
@Component({
  selector: 'lyr-progress-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'progressbar',
    'aria-valuemin': '0',
    'aria-valuemax': '100',
    '[attr.aria-valuenow]': 'percent()',
    '[attr.aria-label]': 'label()',
  },
  template: `<div class="fill" [style.width.%]="percent()"></div>`,
  styles: `
    :host {
      display: block;
      height: 6px;
      overflow: hidden;
      border-radius: 999px;
      background: var(--color-bg-sunken);
    }
    .fill {
      height: 100%;
      border-radius: 999px;
      background: var(--color-accent-default);
      transition: width 400ms ease;
    }
    @media (prefers-reduced-motion: reduce) {
      .fill {
        transition: none;
      }
    }
  `,
})
export class ProgressBar {
  readonly value = input.required<number>();
  readonly label = input.required<string>();

  protected readonly percent = computed(() =>
    Math.round(Math.min(1, Math.max(0, this.value())) * 100),
  );
}
