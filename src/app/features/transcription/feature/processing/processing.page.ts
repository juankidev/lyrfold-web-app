import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  untracked,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';

import { Button } from '../../../../shared/ui/button/button';
import { ProgressBar } from '../../../../shared/ui/progress-bar/progress-bar';
import { ProcessingSteps } from '../../ui/processing-steps/processing-steps';
import { ReadingIllustration } from '../../ui/reading-illustration/reading-illustration';
import { NEEDS_NEW_PHOTO, ProcessingStore } from './processing.store';

@Component({
  selector: 'lyr-processing-page',
  imports: [
    RouterLink,
    TranslocoDirective,
    Button,
    ProgressBar,
    ProcessingSteps,
    ReadingIllustration,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './processing.page.html',
  styleUrl: './processing.page.scss',
})
export class ProcessingPage {
  protected readonly store = inject(ProcessingStore);
  private readonly router = inject(Router);

  /** Poem id, bound from the route (`poems/:id/processing`). */
  readonly id = input.required<string>();

  protected readonly needsNewPhoto = computed(() =>
    NEEDS_NEW_PHOTO.includes(this.store.failureReason()),
  );

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() =>
        this.store.load(id, () => void this.router.navigate(['/poems', id, 'review'])),
      );
    });
  }
}
