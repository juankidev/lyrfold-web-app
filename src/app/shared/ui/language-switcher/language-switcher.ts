import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

export interface LanguageOption {
  readonly code: string;
  /** Shown in the language's own name ("Español"), never translated. */
  readonly label: string;
  /** Compact form for narrow screens ("ES"). */
  readonly short: string;
}

@Component({
  selector: 'lyr-language-switcher',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './language-switcher.html',
  styleUrl: './language-switcher.scss',
})
export class LanguageSwitcher {
  readonly options = input.required<readonly LanguageOption[]>();
  readonly active = input.required<string>();
  /** Accessible name of the group, already translated by the parent. */
  readonly label = input.required<string>();
  readonly changed = output<string>();
}
