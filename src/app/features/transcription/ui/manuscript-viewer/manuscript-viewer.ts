import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';

import { Button } from '../../../../shared/ui/button/button';
import { PageImage } from '../../../../shared/ui/page-image/page-image';
import { ManuscriptPage } from '../../data/transcription.model';
import { ManuscriptLightbox } from '../manuscript-lightbox/manuscript-lightbox';

/**
 * The original manuscript: the active page on a stage, and a thumbnail per page.
 * The page can be opened full screen to read the handwriting up close.
 */
@Component({
  selector: 'lyr-manuscript-viewer',
  imports: [TranslocoDirective, Button, PageImage, ManuscriptLightbox],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './manuscript-viewer.html',
  styleUrl: './manuscript-viewer.scss',
})
export class ManuscriptViewer {
  readonly pages = input.required<readonly ManuscriptPage[]>();
  readonly activeId = input<string | null>(null);
  readonly selected = output<string>();

  protected readonly zoomed = signal(false);
  private readonly opener = viewChild('opener', { read: ElementRef<HTMLButtonElement> });

  protected closeUp(): void {
    this.zoomed.set(false);
    this.opener()?.nativeElement.focus(); // back where the user was
  }

  protected readonly active = computed(
    () => this.pages().find((page) => page.id === this.activeId()) ?? null,
  );
}
