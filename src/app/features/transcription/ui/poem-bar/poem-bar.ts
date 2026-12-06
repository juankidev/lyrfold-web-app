import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Badge, BadgeTone } from '../../../../shared/ui/badge/badge';
import { PoemStatus } from '../../data/transcription.model';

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
  templateUrl: './poem-bar.html',
  styleUrl: './poem-bar.scss',
})
export class PoemBar {
  readonly title = input.required<string>();
  readonly statusLabel = input.required<string>();
  readonly statusTone = input.required<BadgeTone>();
  readonly backLabel = input.required<string>();
  readonly backLink = input('/');
}
