import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

export interface ChipOption {
  readonly value: string;
  readonly label: string;
}

/** Single-select group of filter chips. */
@Component({
  selector: 'lyr-filter-chips',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="chips" role="group" [attr.aria-label]="label()">
      @for (option of options(); track option.value) {
        <button
          type="button"
          class="chip"
          [attr.aria-pressed]="option.value === active()"
          (click)="changed.emit(option.value)"
        >
          {{ option.label }}
        </button>
      }
    </div>
  `,
  styles: `
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-8);
    }
    .chip {
      padding: var(--space-8) var(--space-16);
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-full);
      background: var(--color-bg-surface);
      color: var(--color-text-primary);
      font: 500 14px/1.5 var(--font-ui);
      cursor: pointer;
    }
    .chip[aria-pressed='true'] {
      border-color: var(--color-accent-default);
      background: var(--color-accent-default);
      color: var(--color-text-on-accent);
    }
  `,
})
export class FilterChips {
  readonly options = input.required<readonly ChipOption[]>();
  readonly active = input.required<string>();
  /** Accessible name of the group, already translated by the parent. */
  readonly label = input.required<string>();
  readonly changed = output<string>();
}
