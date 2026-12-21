import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';

import { Button } from '../../../../shared/ui/button/button';
import { formatShortDate } from '../../../../shared/utils/format-date';
import { PoemSummary } from '../../data/poem.model';
import { PoemStatusBadge } from '../poem-status-badge/poem-status-badge';

/**
 * Library card. The title is the single interactive element; its ::after stretches
 * over the whole card so the card is one target for mouse, touch and screen readers.
 * The actions sit above that layer: archive a poem, or restore / delete one that is archived.
 * Deleting is permanent, so it asks first, inside the card.
 */
@Component({
  selector: 'lyr-poem-card',
  imports: [TranslocoDirective, Button, PoemStatusBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './poem-card.html',
  styleUrl: './poem-card.scss',
})
export class PoemCard {
  private readonly transloco = inject(TranslocoService);

  readonly poem = input.required<PoemSummary>();
  /** True while an action runs on this poem. */
  readonly busy = input(false);
  readonly opened = output<string>();
  readonly archived = output<string>();
  readonly restored = output<string>();
  readonly removed = output<string>();

  protected readonly confirming = signal(false);

  protected confirmDelete(): void {
    this.removed.emit(this.poem().id);
    this.confirming.set(false);
  }

  private readonly lang = toSignal(this.transloco.langChanges$, {
    initialValue: this.transloco.getActiveLang(),
  });

  protected readonly updated = computed(() => formatShortDate(this.poem().updatedAt, this.lang()));
}
