import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { THEME_STORAGE_KEY, ThemeService } from './theme.service';

describe('ThemeService', () => {
  let systemDark: boolean;
  let onSystemChange: (() => void) | undefined;

  function create(): ThemeService {
    return TestBed.inject(ThemeService);
  }

  const root = () => TestBed.inject(DOCUMENT).documentElement;

  beforeEach(() => {
    systemDark = false;
    onSystemChange = undefined;
    localStorage.clear();
    delete document.documentElement.dataset['theme'];
    vi.stubGlobal('matchMedia', () => ({
      get matches() {
        return systemDark;
      },
      addEventListener: (_: string, listener: () => void) => (onSystemChange = listener),
    }));
  });

  afterEach(() => vi.unstubAllGlobals());

  it('follows the system when nothing was chosen', () => {
    systemDark = true;

    const theme = create();

    expect(theme.active()).toBe('dark');
    expect(root().dataset['theme']).toBeUndefined();
  });

  it('follows the system when it changes while the app is open', () => {
    const theme = create();

    systemDark = true;
    onSystemChange?.();

    expect(theme.active()).toBe('dark');
  });

  it('keeps the choice of the author over the system', () => {
    systemDark = true;
    const theme = create();

    theme.toggle();

    expect(theme.active()).toBe('light');
    expect(root().dataset['theme']).toBe('light');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
  });

  it('restores a saved choice', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');

    const theme = create();

    expect(theme.active()).toBe('dark');
    expect(root().dataset['theme']).toBe('dark');
  });

  it('goes back to following the system once the choice matches it again', () => {
    const theme = create();

    theme.toggle();
    theme.toggle();

    expect(theme.active()).toBe('light');
    expect(root().dataset['theme']).toBeUndefined();
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
  });
});
