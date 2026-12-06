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
  template: `
    <ng-container *transloco="let t">
      <a class="skip" href="#main">{{ t('app.skipToContent') }}</a>
      <header class="header">
        <a class="brand" routerLink="/">{{ t('app.name') }}</a>
        <nav>
          <a class="nav-link" routerLink="/">{{ t('nav.library') }}</a>
        </nav>
        <lyr-language-switcher
          [options]="languages"
          [active]="language.active()"
          [label]="t('language.label')"
          (changed)="onLanguageChange($event)"
        />
        <a lyrButton class="new-poem" routerLink="/poems/new">
          <svg class="plus" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
            <path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
          </svg>
          <span class="label">{{ t('nav.newPoem') }}</span>
        </a>
      </header>
      <main id="main"><router-outlet /></main>
    </ng-container>
  `,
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
