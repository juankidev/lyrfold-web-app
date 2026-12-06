import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type StepState = 'done' | 'active' | 'pending';

export interface ProcessingStep {
  readonly label: string;
  readonly state: StepState;
}

/** The stages of the work, in order. State is never shown by color alone: each has its own mark. */
@Component({
  selector: 'lyr-processing-steps',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol class="steps">
      @for (step of steps(); track $index) {
        <li class="step" [attr.data-state]="step.state" [attr.aria-current]="step.state === 'active' ? 'step' : null">
          <span class="mark" aria-hidden="true">
            @switch (step.state) {
              @case ('done') {
                <svg viewBox="0 0 24 24" width="24" height="24">
                  <path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              }
              @case ('active') {
                <span class="dot"></span>
              }
              @default {
                <span class="ring"></span>
              }
            }
          </span>
          <span class="label">{{ step.label }}</span>
        </li>
      }
    </ol>
  `,
  styles: `
    .steps {
      display: flex;
      flex-direction: column;
      gap: var(--space-12);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .step {
      display: flex;
      align-items: center;
      gap: var(--space-12);
      color: var(--color-text-secondary);
      font: 400 16px/1.5 var(--font-ui);
    }
    .step[data-state='done'],
    .step[data-state='active'] {
      color: var(--color-text-primary);
      font-size: 14px;
    }
    .mark {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 24px;
      height: 24px;
    }
    .step[data-state='done'] .mark {
      color: var(--color-status-success);
    }
    .dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: var(--color-accent-default);
    }
    .ring {
      width: 10px;
      height: 10px;
      box-sizing: border-box;
      border: 1.5px solid var(--color-border-strong);
      border-radius: 50%;
    }
  `,
})
export class ProcessingSteps {
  readonly steps = input.required<readonly ProcessingStep[]>();
}
