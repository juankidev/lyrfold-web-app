import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { Button } from './button';

@Component({
  imports: [Button],
  template: `<button lyrButton variant="secondary" [disabled]="off">Save</button>`,
})
class Host {
  off = true;
}

describe('Button', () => {
  it('keeps the native button, projects its label and exposes the variant', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button');

    expect(button.textContent?.trim()).toBe('Save');
    expect(button.getAttribute('data-variant')).toBe('secondary');
    expect(button.disabled).toBe(true);
  });
});
