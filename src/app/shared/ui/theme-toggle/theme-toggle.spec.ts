import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';

import { ThemeToggle } from './theme-toggle';

describe('ThemeToggle', () => {
  it('is a named button that asks to switch', async () => {
    const fixture = TestBed.createComponent(ThemeToggle);
    fixture.componentRef.setInput('dark', false);
    fixture.componentRef.setInput('label', 'Switch to dark mode');
    const toggled = vi.fn();
    fixture.componentInstance.toggled.subscribe(toggled);
    await fixture.whenStable();
    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button');

    button.click();

    expect(button.getAttribute('aria-label')).toBe('Switch to dark mode');
    expect(toggled).toHaveBeenCalledOnce();
  });
});
