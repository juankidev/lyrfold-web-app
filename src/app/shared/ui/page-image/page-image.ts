import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

import { cropInTurnedFrame, FULL_CROP, isFullCrop, PageCrop } from './page-crop';

/**
 * A page photo turned and cropped with CSS only: the original file is never changed.
 * It fills the box its parent gives it (the parent must have a size), and either fits
 * inside it (`contain`) or covers it (`cover`). With no photo it draws a ruled sheet.
 */
@Component({
  selector: 'lyr-page-image',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './page-image.html',
  styleUrl: './page-image.scss',
  host: { '[attr.fit]': 'fit()' },
})
export class PageImage {
  readonly src = input<string | null>(null);
  readonly alt = input('');
  /** Clockwise turn in degrees: 0, 90, 180 or 270. */
  readonly rotation = input(0);
  /** The part to show, as it was stored (on the photo before turning). Null shows all of it. */
  readonly crop = input<PageCrop | null>(null);
  readonly fit = input<'contain' | 'cover'>('contain');

  /** Size of the photo as it is stored, known once it has loaded. */
  private readonly natural = signal<{ width: number; height: number } | null>(null);

  protected readonly sideways = computed(() => this.rotation() % 180 !== 0);

  /** The crop as seen after turning, which is what is laid out. */
  private readonly rect = computed(() =>
    isFullCrop(this.crop()) ? FULL_CROP : cropInTurnedFrame(this.crop()!, this.rotation()),
  );

  /** Width over height of the whole photo after turning (a sheet of paper while unknown). */
  private readonly frameRatio = computed(() => {
    const natural = this.natural();
    const base = natural ? natural.width / natural.height : 5 / 7;
    return this.sideways() ? 1 / base : base;
  });

  protected readonly ratio = computed(
    () => (this.frameRatio() * this.rect().width) / this.rect().height,
  );

  /** Photo size and place, as a percentage of the visible box. */
  protected readonly width = computed(() =>
    this.sideways() ? 100 / (this.ratio() * this.rect().height) : 100 / this.rect().width,
  );
  protected readonly height = computed(() =>
    this.sideways() ? (100 * this.ratio()) / this.rect().width : 100 / this.rect().height,
  );
  protected readonly left = computed(() => ((0.5 - this.rect().x) / this.rect().width) * 100);
  protected readonly top = computed(() => ((0.5 - this.rect().y) / this.rect().height) * 100);

  protected loaded(event: Event): void {
    const image = event.target as HTMLImageElement;
    if (image.naturalWidth > 0 && image.naturalHeight > 0) {
      this.natural.set({ width: image.naturalWidth, height: image.naturalHeight });
    }
  }
}
