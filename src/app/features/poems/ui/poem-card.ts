import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';

import { Button } from '../../../shared/ui/button/button';
import { formatShortDate } from '../../../shared/utils/format-date';
import { PoemSummary } from '../data/poem.model';
import { PoemStatusBadge } from './poem-status-badge';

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
  template: `
    <article class="card" *transloco="let t; prefix: 'poems'">
      <div class="thumb" aria-hidden="true">
        @if (poem().thumbnailUrl; as url) {
          <img [src]="url" alt="" loading="lazy" />
        }
      </div>
      <div class="body">
        <h3 class="title">
          <button type="button" class="open" (click)="opened.emit(poem().id)">
            {{ poem().title || t('card.untitled') }}
          </button>
        </h3>
        <p class="meta">{{ t('card.meta', { pageCount: poem().pageCount, date: updated() }) }}</p>
        <lyr-poem-status-badge [status]="poem().status" />

        <div class="actions">
          @if (poem().status !== 'archived') {
            <button lyrButton variant="ghost" type="button" [disabled]="busy()" (click)="archived.emit(poem().id)">
              {{ t('card.archive') }}
            </button>
          } @else if (confirming()) {
            <div class="confirm" role="alertdialog" [attr.aria-labelledby]="'delete-' + poem().id">
              <p [id]="'delete-' + poem().id">{{ t('card.deleteQuestion') }}</p>
              <div class="confirm-actions">
                <button lyrButton variant="secondary" type="button" [disabled]="busy()" (click)="confirmDelete()">
                  {{ t('card.deleteYes') }}
                </button>
                <button lyrButton variant="ghost" type="button" (click)="confirming.set(false)">
                  {{ t('card.deleteNo') }}
                </button>
              </div>
            </div>
          } @else {
            <button lyrButton variant="ghost" type="button" [disabled]="busy()" (click)="restored.emit(poem().id)">
              {{ t('card.restore') }}
            </button>
            <button lyrButton variant="ghost" type="button" [disabled]="busy()" (click)="confirming.set(true)">
              {{ t('card.delete') }}
            </button>
          }
        </div>
      </div>
    </article>
  `,
  styles: `
    :host {
      display: block;
      height: 100%; /* fill the grid cell so cards in a row share one height */
    }
    .card {
      position: relative;
      display: flex;
      flex-direction: column;
      height: 100%;
      overflow: hidden;
      border: 1px solid var(--color-border-subtle);
      border-radius: var(--radius-lg);
      background: var(--color-bg-surface);
    }
    .card:hover {
      border-color: var(--color-border-strong);
    }
    .card:focus-within {
      outline: 2px solid var(--color-focus-ring);
      outline-offset: 2px;
    }
    .thumb {
      height: 176px;
      background:
        repeating-linear-gradient(
          to bottom,
          transparent 0 27px,
          var(--color-border-subtle) 27px 28px
        ),
        var(--color-bg-surface);
      background-position: 0 12px;
    }
    .thumb img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .body {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: var(--space-8);
      padding: var(--space-16);
    }
    .title {
      margin: 0;
      font-size: 22px;
      line-height: 1.3;
    }
    .open {
      padding: 0;
      border: 0;
      background: none;
      color: var(--color-text-primary);
      font: inherit;
      text-align: left;
      cursor: pointer;
    }
    .open::after {
      content: '';
      position: absolute;
      inset: 0;
    }
    .open:focus-visible {
      outline: none; /* the card shows the focus ring via :focus-within */
    }
    .meta {
      margin: 0;
      color: var(--color-text-secondary);
      font-size: 14px;
    }
    .actions {
      position: relative; /* above the stretched link, so these stay clickable */
      z-index: 1;
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-8);
      margin-top: var(--space-4);
    }
    .confirm {
      display: flex;
      flex-direction: column;
      gap: var(--space-8);
    }
    .confirm p {
      margin: 0;
      font-size: 14px;
    }
    .confirm-actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-8);
    }
    @media (max-width: 640px) {
      .card {
        flex-direction: row;
      }
      .thumb {
        flex: 0 0 88px;
        height: auto;
      }
    }
  `,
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
