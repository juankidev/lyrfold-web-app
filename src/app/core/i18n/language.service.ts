import { DOCUMENT } from '@angular/common';
import { inject, Injectable, signal } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';

import { AppLang, DEFAULT_LANG, isAppLang, LANG_STORAGE_KEY } from './i18n.config';

/**
 * Owns the UI language. The UI language is independent of the language of the poems.
 * Resolution order: saved choice, then browser language, then the default.
 */
@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly transloco = inject(TranslocoService);
  private readonly document = inject(DOCUMENT);

  private readonly _active = signal<AppLang>(DEFAULT_LANG);
  readonly active = this._active.asReadonly();

  init(): void {
    this.apply(this.resolveInitial());
  }

  use(lang: AppLang): void {
    this.apply(lang);
    this.persist(lang);
  }

  private apply(lang: AppLang): void {
    this.transloco.setActiveLang(lang);
    this.document.documentElement.lang = lang;
    this._active.set(lang);
  }

  private resolveInitial(): AppLang {
    const saved = this.read();
    if (isAppLang(saved)) return saved;

    const browser = this.document.defaultView?.navigator.language?.slice(0, 2).toLowerCase();
    return isAppLang(browser) ? browser : DEFAULT_LANG;
  }

  private read(): string | null {
    try {
      return this.document.defaultView?.localStorage.getItem(LANG_STORAGE_KEY) ?? null;
    } catch {
      return null; // storage can be blocked (private mode, policy)
    }
  }

  private persist(lang: AppLang): void {
    try {
      this.document.defaultView?.localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // Choice just won't survive a reload.
    }
  }
}
