import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';

import { isAppLang } from './core/i18n/i18n.config';
import { LanguageService } from './core/i18n/language.service';
import { Button } from './shared/ui/button/button';
import { LanguageOption, LanguageSwitcher } from './shared/ui/language-switcher/language-switcher';

@Component({
  selector: 'lyr-root',
  imports: [RouterOutlet, RouterLink, TranslocoDirective, Button, LanguageSwitcher],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly language = inject(LanguageService);

  protected readonly languages: readonly LanguageOption[] = [
    { code: 'en', label: 'English', short: 'EN' },
    { code: 'es', label: 'Español', short: 'ES' },
  ];

  protected onLanguageChange(code: string): void {
    if (isAppLang(code)) this.language.use(code);
  }
}
