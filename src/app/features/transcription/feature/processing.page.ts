import { ChangeDetectionStrategy, Component, computed, effect, inject, input, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';

import { Button } from '../../../shared/ui/button/button';
import { ProgressBar } from '../../../shared/ui/progress-bar/progress-bar';
import { ProcessingSteps } from '../ui/processing-steps';
import { ReadingIllustration } from '../ui/reading-illustration';
import { NEEDS_NEW_PHOTO, ProcessingStore } from './processing.store';

@Component({
  selector: 'lyr-processing-page',
  imports: [RouterLink, TranslocoDirective, Button, ProgressBar, ProcessingSteps, ReadingIllustration],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="processing" *transloco="let t; prefix: 'transcription'">
      @switch (store.phase()) {
        @case ('noPages') {
          <div class="message" role="alert">
            <h1>{{ t('processing.noPages.heading') }}</h1>
            <p class="lead">{{ t('processing.noPages.lead') }}</p>
            <div class="actions">
              <!-- The capture screen owns this URL; only the URL is shared between screens. -->
              <a lyrButton [routerLink]="['/poems', id(), 'manuscript']">{{ t('processing.noPages.action') }}</a>
              <a lyrButton variant="ghost" routerLink="/">{{ t('processing.back') }}</a>
            </div>
          </div>
        }
        @case ('notFound') {
          <div class="message" role="alert">
            <h1>{{ t('processing.notFound') }}</h1>
            <div class="actions">
              <a lyrButton variant="ghost" routerLink="/">{{ t('processing.back') }}</a>
            </div>
          </div>
        }
        @case ('failed') {
          <div class="message" role="alert">
            <h1>{{ t('processing.failed.heading') }}</h1>
            <p class="lead">{{ t('processing.failed.reasons.' + store.failureReason()) }}</p>
            <div class="actions">
              <button lyrButton type="button" (click)="store.retry()">{{ t('processing.failed.retry') }}</button>
              @if (needsNewPhoto()) {
                <a lyrButton variant="ghost" [routerLink]="['/poems', id(), 'manuscript']">{{ t('processing.failed.addPhoto') }}</a>
              }
              <a lyrButton variant="ghost" routerLink="/">{{ t('processing.back') }}</a>
            </div>
          </div>
        }
        @default {
          @let preparing = store.phase() === 'preparing';
          <lyr-reading-illustration />
          <div class="heading">
            <p class="eyebrow">{{ t('processing.eyebrow') }}</p>
            <h1>{{ t('processing.heading') }}</h1>
            <p class="lead lead-wide">{{ t('processing.lead') }}</p>
            <p class="lead lead-narrow">{{ t('processing.leadNarrow') }}</p>
          </div>
          <lyr-progress-bar class="bar" [value]="store.progress()" [label]="t('processing.progress')" />
          <div class="steps">
            <lyr-processing-steps
              [steps]="[
                { label: t('processing.steps.saved'), state: 'done' },
                { label: t('processing.steps.reading'), state: preparing ? 'done' : 'active' },
                { label: t('processing.steps.preparing'), state: preparing ? 'active' : 'pending' },
              ]"
            />
          </div>
          <p class="visually-hidden" role="status">
            {{ preparing ? t('processing.steps.preparing') : t('processing.steps.reading') }}
          </p>
          <a lyrButton variant="ghost" routerLink="/">{{ t('processing.back') }}</a>
        }
      }
    </section>
  `,
  styles: `
    .processing {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--space-32);
      max-width: 520px;
      margin: 0 auto;
      padding: var(--space-96) var(--space-4);
    }
    .heading,
    .message {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--space-8);
      text-align: center;
    }
    .message {
      gap: var(--space-16);
    }
    .eyebrow {
      margin: 0;
      color: var(--color-text-accent);
      font: 500 12px/1.3 var(--font-ui);
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }
    h1 {
      font-size: 28px;
      line-height: 1.3;
    }
    .lead {
      margin: 0;
      max-width: 440px;
      color: var(--color-text-secondary);
      font-size: 16px;
    }
    .lead-narrow {
      display: none;
    }
    .bar,
    .steps {
      width: 100%;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: var(--space-12);
    }
    .visually-hidden {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
    @media (max-width: 640px) {
      .processing {
        gap: var(--space-24);
        padding: var(--space-64) var(--space-24) var(--space-24);
      }
      .lead-wide,
      .steps {
        display: none; /* the bar and the live status are enough on a small screen */
      }
      .lead-narrow {
        display: block;
        font-size: 14px;
      }
    }
  `,
})
export class ProcessingPage {
  protected readonly store = inject(ProcessingStore);
  private readonly router = inject(Router);

  /** Poem id, bound from the route (`poems/:id/processing`). */
  readonly id = input.required<string>();

  protected readonly needsNewPhoto = computed(() => NEEDS_NEW_PHOTO.includes(this.store.failureReason()));

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => this.store.load(id, () => void this.router.navigate(['/poems', id, 'review'])));
    });
  }
}
