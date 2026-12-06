import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

export interface ChipOption {
  readonly value: string;
  readonly label: string;
}

/** Single-select group of filter chips. */
@Component({
  selector: 'lyr-filter-chips',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './filter-chips.html',
  styleUrl: './filter-chips.scss',
})
export class FilterChips {
  readonly options = input.required<readonly ChipOption[]>();
  readonly active = input.required<string>();
  /** Accessible name of the group, already translated by the parent. */
  readonly label = input.required<string>();
  readonly changed = output<string>();
}
