import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { ProgressBar } from './progress-bar';

function render(value: number) {
  const fixture = TestBed.createComponent(ProgressBar);
  fixture.componentRef.setInput('value', value);
  fixture.componentRef.setInput('label', 'Reading progress');
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('ProgressBar', () => {
  it('exposes its progress to assistive technology', () => {
    const el = render(0.42);

    expect(el.getAttribute('role')).toBe('progressbar');
    expect(el.getAttribute('aria-valuenow')).toBe('42');
    expect(el.getAttribute('aria-label')).toBe('Reading progress');
  });

  it('fills the bar by the same amount', () => {
    const fill = render(0.5).querySelector<HTMLElement>('.fill')!;

    expect(fill.style.width).toBe('50%');
  });

  it.each([
    [-1, '0'],
    [2, '100'],
  ])('clamps %s to a valid percentage', (value, expected) => {
    expect(render(value).getAttribute('aria-valuenow')).toBe(expected);
  });
});
