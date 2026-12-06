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
  templateUrl: './processing-steps.html',
  styleUrl: './processing-steps.scss',
})
export class ProcessingSteps {
  readonly steps = input.required<readonly ProcessingStep[]>();
}
