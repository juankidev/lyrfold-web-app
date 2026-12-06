import { TestBed } from '@angular/core/testing';
import { TranslocoService } from '@jsverse/transloco';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { LANG_STORAGE_KEY } from './i18n.config';
import { LanguageService } from './language.service';

describe('LanguageService', () => {
  const setActiveLang = vi.fn();

  function create(): LanguageService {
    TestBed.configureTestingModule({
      providers: [{ provide: TranslocoService, useValue: { setActiveLang } }],
    });
    return TestBed.inject(LanguageService);
  }

  beforeEach(() => {
    setActiveLang.mockClear();
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('uses the saved language when it is supported', () => {
    localStorage.setItem(LANG_STORAGE_KEY, 'es');
    const service = create();

    service.init();

    expect(service.active()).toBe('es');
    expect(setActiveLang).toHaveBeenCalledWith('es');
    expect(document.documentElement.lang).toBe('es');
  });

  it('ignores an unsupported saved value and falls back to the browser language', () => {
    localStorage.setItem(LANG_STORAGE_KEY, 'fr');
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('es-AR');
    const service = create();

    service.init();

    expect(service.active()).toBe('es');
  });

  it('falls back to English when neither saved nor browser language is supported', () => {
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('de-DE');
    const service = create();

    service.init();

    expect(service.active()).toBe('en');
  });

  it('persists the choice when the user switches language', () => {
    const service = create();

    service.use('es');

    expect(localStorage.getItem(LANG_STORAGE_KEY)).toBe('es');
    expect(service.active()).toBe('es');
  });

  it('keeps working when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const service = create();

    expect(() => service.init()).not.toThrow();
    expect(() => service.use('es')).not.toThrow();
    expect(service.active()).toBe('es');
  });
});
