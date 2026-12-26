import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/** A sun or moon button. It shows the theme a click would switch to. */
@Component({
  selector: 'lyr-theme-toggle',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './theme-toggle.html',
  styleUrl: './theme-toggle.scss',
})
export class ThemeToggle {
  readonly dark = input.required<boolean>();
  /** Accessible name of the action, already translated by the parent. */
  readonly label = input.required<string>();
  readonly toggled = output<void>();
}
