import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { LanguageSwitcher } from './language-switcher';

describe('LanguageSwitcher', () => {
  let fixture: ComponentFixture<LanguageSwitcher>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [LanguageSwitcher] }).compileComponents();
    fixture = TestBed.createComponent(LanguageSwitcher);
    fixture.componentRef.setInput('options', [
      { code: 'en', label: 'English', short: 'EN' },
      { code: 'es', label: 'Español', short: 'ES' },
    ]);
    fixture.componentRef.setInput('active', 'en');
    fixture.componentRef.setInput('label', 'Language');
    fixture.detectChanges();
  });

  function buttons(): HTMLButtonElement[] {
    return Array.from(fixture.nativeElement.querySelectorAll('button'));
  }

  it('shows each language by its own name and marks the active one as pressed', () => {
    const names = buttons().map((b) => b.querySelector('.full')?.textContent?.trim());
    expect(names).toEqual(['English', 'Español']);
    expect(buttons().map((b) => b.getAttribute('aria-pressed'))).toEqual(['true', 'false']);
  });

  it('emits the chosen language code', () => {
    const emitted: string[] = [];
    fixture.componentInstance.changed.subscribe((code) => emitted.push(code));

    buttons()[1].click();

    expect(emitted).toEqual(['es']);
  });

  it('exposes an accessible group name', () => {
    expect(fixture.nativeElement.querySelector('[role="group"]').getAttribute('aria-label')).toBe(
      'Language',
    );
  });
});
