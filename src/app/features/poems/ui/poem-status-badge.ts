import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';

import { Badge, BadgeTone } from '../../../shared/ui/badge/badge';
import { PoemStatus } from '../data/poem.model';

const TONES: Record<PoemStatus, BadgeTone> = {
  draft: 'neutral',
  in_review: 'warning',
  completed: 'success',
  archived: 'outline',
};

/** Dumb component: maps a poem status to a labelled badge. */
@Component({
  selector: 'lyr-poem-status-badge',
  imports: [TranslocoDirective, Badge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <lyr-badge [tone]="tone()" *transloco="let t; prefix: 'poems'">{{ t('status.' + status()) }}</lyr-badge>
  `,
})
export class PoemStatusBadge {
  readonly status = input.required<PoemStatus>();

  protected readonly tone = computed(() => TONES[this.status()]);
}
