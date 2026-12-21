import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { ProcessingStep, ProcessingSteps } from './processing-steps';

function render(steps: ProcessingStep[]): HTMLElement {
  const fixture = TestBed.createComponent(ProcessingSteps);
  fixture.componentRef.setInput('steps', steps);
  fixture.detectChanges();
  return fixture.nativeElement;
}

describe('ProcessingSteps', () => {
  const steps: ProcessingStep[] = [
    { label: 'Photo saved safely', state: 'done' },
    { label: 'Reading your handwriting', state: 'active' },
    { label: 'Preparing your review', state: 'pending' },
  ];

  it('lists the steps in order', () => {
    const labels = Array.from(render(steps).querySelectorAll('.label')).map((el) => el.textContent);

    expect(labels).toEqual([
      'Photo saved safely',
      'Reading your handwriting',
      'Preparing your review',
    ]);
  });

  it('marks only the active step as the current one, for assistive technology', () => {
    const items = Array.from(render(steps).querySelectorAll('li'));

    expect(items.map((li) => li.getAttribute('aria-current'))).toEqual([null, 'step', null]);
  });

  it('gives each state its own mark, so state is not shown by color alone', () => {
    const el = render(steps);

    expect(el.querySelectorAll('svg')).toHaveLength(1); // the check
    expect(el.querySelectorAll('.dot')).toHaveLength(1);
    expect(el.querySelectorAll('.ring')).toHaveLength(1);
  });
});
