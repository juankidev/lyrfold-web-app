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

@Component({
  imports: [Button],
  template: `<a lyrButton size="large">Go</a><button lyrButton>Plain</button>`,
})
class SizeHost {}

describe('Button', () => {
  it('keeps the native button, projects its label and exposes the variant', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button');

    expect(button.textContent?.trim()).toBe('Save');
    expect(button.getAttribute('data-variant')).toBe('secondary');
    expect(button.disabled).toBe(true);
  });

  it('is the default size unless asked to be large', () => {
    const fixture = TestBed.createComponent(SizeHost);
    fixture.detectChanges();
    const large: HTMLElement = fixture.nativeElement.querySelector('a');
    const plain: HTMLElement = fixture.nativeElement.querySelector('button');

    expect(large.getAttribute('data-size')).toBe('large');
    expect(plain.getAttribute('data-size')).toBe('default');
  });
});
