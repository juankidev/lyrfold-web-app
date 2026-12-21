import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { StepProgress } from './step-progress';

@Component({
  imports: [StepProgress],
  template: `<lyr-step-progress [current]="current()" [total]="2" label="Step 1 of 2" />`,
})
class Host {
  readonly current = signal(1);
}

function setup() {
  const fixture = TestBed.createComponent(Host);
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

const reached = (el: HTMLElement): boolean[] =>
  Array.from(el.querySelectorAll('.bar')).map((bar) => bar.classList.contains('reached'));

describe('StepProgress', () => {
  it('says the step in words', () => {
    expect(setup().el.querySelector('.label')!.textContent).toBe('Step 1 of 2');
  });

  it('fills the bars up to the current step', () => {
    const { fixture, el } = setup();
    expect(reached(el)).toEqual([true, false]);

    fixture.componentInstance.current.set(2);
    fixture.detectChanges();

    expect(reached(el)).toEqual([true, true]);
  });

  it('hides the bars from assistive technology: the text says it all', () => {
    expect(setup().el.querySelector('.bars')!.getAttribute('aria-hidden')).toBe('true');
  });
});
