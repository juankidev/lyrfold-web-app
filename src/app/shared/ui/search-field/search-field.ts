import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/** Pill-shaped search input. Emits on every keystroke; the parent owns the value. */
@Component({
  selector: 'lyr-search-field',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './search-field.html',
  styleUrl: './search-field.scss',
})
export class SearchField {
  readonly value = input('');
  readonly label = input.required<string>();
  readonly placeholder = input('');
  readonly valueChange = output<string>();
}
