import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';

import { Button } from '../../../../shared/ui/button/button';
import {
  clampCrop,
  cropFromTurnedFrame,
  cropInTurnedFrame,
  FULL_CROP,
  PageCrop,
} from '../../../../shared/ui/page-image/page-crop';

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
  templateUrl: './crop-panel.html',
  styleUrl: './crop-panel.scss',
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
    const seen = clampCrop({
      x: t.left,
      y: t.top,
      width: 1 - t.left - t.right,
      height: 1 - t.top - t.bottom,
    });
    return cropFromTurnedFrame(seen, this.rotation());
  });

  protected readonly hasCrop = computed(() => this.draft() !== null || this.crop() !== null);

  protected percent(side: Side): number {
    return Math.round(this.trims()[side] * 100);
  }

  protected trim(side: Side, event: Event): void {
    const value = Math.min(
      Math.max(Number((event.target as HTMLInputElement).value) / 100, 0),
      MAX_TRIM,
    );
    this.trims.update((t) => ({ ...t, [side]: value }));
    this.changed.emit(this.draft());
  }

  protected reset(): void {
    this.trims.set({ left: 0, top: 0, right: 0, bottom: 0 });
    this.changed.emit(null);
  }
}
