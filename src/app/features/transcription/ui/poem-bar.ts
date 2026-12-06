import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Badge, BadgeTone } from '../../../shared/ui/badge/badge';
import { PoemStatus } from '../data/transcription.model';

/** Badge tone for each poem status. Shared by the screens that show the poem bar. */
export const STATUS_TONES: Record<PoemStatus, BadgeTone> = {
  draft: 'neutral',
  in_review: 'warning',
  completed: 'success',
  archived: 'outline',
};

/** The bar under the app header: a way back, the poem's title and status, and the screen's actions. */
@Component({
  selector: 'lyr-poem-bar',
  imports: [RouterLink, Badge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="bar">
      <div class="title-group">
        <a class="back" [routerLink]="backLink()" [attr.aria-label]="backLabel()">
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
            <path d="M19 12H5m6-6-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </a>
        <h1>{{ title() }}</h1>
        <lyr-badge [tone]="statusTone()">{{ statusLabel() }}</lyr-badge>
      </div>
      <ng-content />
    </header>
  `,
  styles: `
    .bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-16);
      padding: var(--space-16) var(--space-48);
      border-bottom: 1px solid var(--color-border-subtle);
    }
    .title-group {
      display: flex;
      align-items: center;
      gap: var(--space-16);
      min-width: 0;
    }
    .back {
      display: inline-flex;
      color: var(--color-text-accent);
    }
    h1 {
      font-size: 22px;
      line-height: 1.3;
    }
    @media (max-width: 640px) {
      .bar {
        flex-direction: column;
        align-items: stretch;
        padding: var(--space-12) var(--space-16);
      }
    }
  `,
})
export class PoemBar {
  readonly title = input.required<string>();
  readonly statusLabel = input.required<string>();
  readonly statusTone = input.required<BadgeTone>();
  readonly backLabel = input.required<string>();
  readonly backLink = input('/');
}
