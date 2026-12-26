import { DOCUMENT } from '@angular/common';
import { computed, inject, Injectable, signal } from '@angular/core';

export type Theme = 'light' | 'dark';

/** Also read by the inline script in `index.html`, which paints the saved theme before startup. */
export const THEME_STORAGE_KEY = 'lyrfold.theme';

/**
 * Owns the color theme. It follows the system until the author picks the other one; picking the
 * system's theme again drops the saved choice, so there is no third "automatic" option to think of.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly system = this.document.defaultView?.matchMedia?.('(prefers-color-scheme: dark)');

  private readonly systemTheme = signal<Theme>(this.system?.matches ? 'dark' : 'light');
  private readonly chosen = signal<Theme | null>(this.read());

  readonly active = computed(() => this.chosen() ?? this.systemTheme());

  constructor() {
    this.system?.addEventListener('change', () =>
      this.systemTheme.set(this.system?.matches ? 'dark' : 'light'),
    );
    this.apply();
  }

  toggle(): void {
    const next: Theme = this.active() === 'dark' ? 'light' : 'dark';
    this.chosen.set(next === this.systemTheme() ? null : next);
    this.apply();
    this.persist();
  }

  private apply(): void {
    const root = this.document.documentElement;
    const chosen = this.chosen();
    if (chosen) root.dataset['theme'] = chosen;
    else delete root.dataset['theme'];
  }

  private read(): Theme | null {
    try {
      const saved = this.document.defaultView?.localStorage.getItem(THEME_STORAGE_KEY);
      return saved === 'light' || saved === 'dark' ? saved : null;
    } catch {
      return null; // storage can be blocked (private mode, policy)
    }
  }

  private persist(): void {
    try {
      const storage = this.document.defaultView?.localStorage;
      const chosen = this.chosen();
      if (chosen) storage?.setItem(THEME_STORAGE_KEY, chosen);
      else storage?.removeItem(THEME_STORAGE_KEY);
    } catch {
      // Choice just won't survive a reload.
    }
  }
}
