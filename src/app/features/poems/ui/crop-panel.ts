import { ChangeDetectionStrategy, Component, computed, input, linkedSignal, output } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';

import { Button } from '../../../shared/ui/button/button';
import { clampCrop, cropFromTurnedFrame, cropInTurnedFrame, FULL_CROP, PageCrop } from '../../../shared/ui/page-image/page-crop';

type Side = 'left' | 'top' | 'right' | 'bottom';
const SIDES: readonly Side[] = ['left', 'top', 'right', 'bottom'];
/** Each side may be trimmed up to this much, so the two opposite sides never cross. */
const MAX_TRIM = 0.45;

/**
 * Trims the page from each side with sliders (real inputs: keyboard and screen reader friendly).
 * The sliders work on the page as the user sees it, turned; the crop it emits is stored on the
 * photo as it was taken. Nothing is saved until the user applies it.
 */
@Component({
  selector: 'lyr-crop-panel',
  imports: [TranslocoDirective, Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="panel" role="group" *transloco="let t; prefix: 'poems'" [attr.aria-labelledby]="'crop-title'">
      <h3 id="crop-title" class="title">{{ t('crop.title') }}</h3>
      <p class="hint">{{ t('crop.hint') }}</p>
      @for (side of sides; track side) {
        <label class="row">
          <span>{{ t('crop.' + side) }}</span>
          <input
            type="range"
            min="0"
            [max]="maxPercent"
            step="1"
            [value]="percent(side)"
            (input)="trim(side, $event)"
          />
          <output>{{ percent(side) }}%</output>
        </label>
      }
      <div class="actions">
        <button lyrButton variant="primary" type="button" (click)="applied.emit(draft())">{{ t('crop.apply') }}</button>
        <button lyrButton variant="ghost" type="button" [disabled]="!hasCrop()" (click)="reset()">{{ t('crop.reset') }}</button>
        <button lyrButton variant="ghost" type="button" (click)="cancelled.emit()">{{ t('crop.cancel') }}</button>
      </div>
    </div>
  `,
  styles: `
    .panel {
      display: flex;
      flex-direction: column;
      gap: var(--space-12);
      padding: var(--space-16);
      border: 1px solid var(--color-border-subtle);
      border-radius: var(--radius-lg);
      background: var(--color-bg-surface);
    }
    .title {
      margin: 0;
      font-size: 18px;
    }
    .hint {
      margin: 0;
      color: var(--color-text-secondary);
      font-size: 14px;
    }
    .row {
      display: grid;
      grid-template-columns: 64px 1fr 44px;
      align-items: center;
      gap: var(--space-12);
      font: 400 14px/1.4 var(--font-ui);
    }
    .row input {
      accent-color: var(--color-accent-default);
    }
    .row input:focus-visible {
      outline: 2px solid var(--color-focus-ring);
      outline-offset: 2px;
    }
    output {
      text-align: end;
      color: var(--color-text-secondary);
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-8);
    }
  `,
})
export class CropPanel {
  /** The saved crop (as stored) and the page's turn, to start from. */
  readonly crop = input<PageCrop | null>(null);
  readonly rotation = input(0);

  /** The crop to try out while the user moves a slider. */
  readonly changed = output<PageCrop | null>();
  readonly applied = output<PageCrop | null>();
  readonly cancelled = output<void>();

  protected readonly sides = SIDES;
  protected readonly maxPercent = MAX_TRIM * 100;

  /** How much is trimmed from each side, as seen turned, from 0 to MAX_TRIM. */
  private readonly trims = linkedSignal<Record<Side, number>>(() => {
    const c = cropInTurnedFrame(this.crop() ?? FULL_CROP, this.rotation());
    return {
      left: c.x,
      top: c.y,
      right: 1 - c.x - c.width,
      bottom: 1 - c.y - c.height,
    };
  });

  /** The crop to store for the current trims, or null when nothing is trimmed. */
  protected readonly draft = computed<PageCrop | null>(() => {
    const t = this.trims();
    if (SIDES.every((side) => t[side] < 0.005)) return null;
    const seen = clampCrop({ x: t.left, y: t.top, width: 1 - t.left - t.right, height: 1 - t.top - t.bottom });
    return cropFromTurnedFrame(seen, this.rotation());
  });

  protected readonly hasCrop = computed(() => this.draft() !== null || this.crop() !== null);

  protected percent(side: Side): number {
    return Math.round(this.trims()[side] * 100);
  }

  protected trim(side: Side, event: Event): void {
    const value = Math.min(Math.max(Number((event.target as HTMLInputElement).value) / 100, 0), MAX_TRIM);
    this.trims.update((t) => ({ ...t, [side]: value }));
    this.changed.emit(this.draft());
  }

  protected reset(): void {
    this.trims.set({ left: 0, top: 0, right: 0, bottom: 0 });
    this.changed.emit(null);
  }
}
