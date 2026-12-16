import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';

import { PageImage } from '../../../../shared/ui/page-image/page-image';
import { ManuscriptPage } from '../../data/transcription.model';
import { ManuscriptLightbox } from '../manuscript-lightbox/manuscript-lightbox';

/**
 * A small preview of each page of the original manuscript. A page with a photo opens full
 * screen so the handwriting can be read up close; the photo itself is never changed.
 */
@Component({
  selector: 'lyr-page-thumbnails',
  imports: [TranslocoDirective, PageImage, ManuscriptLightbox],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './page-thumbnails.html',
  styleUrl: './page-thumbnails.scss',
})
export class PageThumbnails {
  readonly pages = input.required<readonly ManuscriptPage[]>();

  private readonly openId = signal<string | null>(null);
  protected readonly open = computed(
    () => this.pages().find((page) => page.id === this.openId()) ?? null,
  );

  private opener: HTMLElement | null = null;

  protected show(page: ManuscriptPage, event: Event): void {
    this.opener = event.currentTarget as HTMLElement;
    this.openId.set(page.id);
  }

  protected close(): void {
    this.openId.set(null);
    this.opener?.focus(); // back where the user was
    this.opener = null;
  }
}
