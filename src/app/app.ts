import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';

import { AuthService } from './core/auth/auth.service';
import { displayName, initialsOf } from './core/auth/user-display';
import { isAppLang } from './core/i18n/i18n.config';
import { LanguageService } from './core/i18n/language.service';
import { ThemeService } from './core/theme/theme.service';
import { Avatar } from './shared/ui/avatar/avatar';
import { Button } from './shared/ui/button/button';
import { LanguageOption, LanguageSwitcher } from './shared/ui/language-switcher/language-switcher';
import { ThemeToggle } from './shared/ui/theme-toggle/theme-toggle';

@Component({
  selector: 'lyr-root',
  imports: [
    RouterOutlet,
    RouterLink,
    TranslocoDirective,
    Avatar,
    Button,
    LanguageSwitcher,
    ThemeToggle,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly language = inject(LanguageService);
  protected readonly theme = inject(ThemeService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** Someone is signed in (never true with demo data, where nobody signs in). */
  protected readonly user = computed(() =>
    this.auth.enabled && this.auth.signedIn() ? this.auth.user() : null,
  );
  protected readonly avatarUrl = this.auth.avatarUrl;
  protected readonly accountName = computed(() => {
    const user = this.user();
    return user ? displayName(user) : '';
  });
  protected readonly accountInitials = computed(() => {
    const user = this.user();
    return user ? initialsOf(user) : '';
  });
  /** The app navigation is for people who are in; a stranger only sees the brand and the language. */
  protected readonly showNav = computed(() => !this.auth.enabled || this.auth.signedIn());

  protected readonly languages: readonly LanguageOption[] = [
    { code: 'en', label: 'English', short: 'EN' },
    { code: 'es', label: 'Español', short: 'ES' },
  ];

  protected async signOut(): Promise<void> {
    await this.auth.signOut();
    await this.router.navigate(['/sign-in']);
  }

  protected onLanguageChange(code: string): void {
    if (isAppLang(code)) this.language.use(code);
  }
}
