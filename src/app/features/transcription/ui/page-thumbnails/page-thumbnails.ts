import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';

import { PageImage } from '../../../../shared/ui/page-image/page-image';
import { ManuscriptPage } from '../../data/transcription.model';

/** A small, read-only preview of each page of the original manuscript. */
@Component({
  selector: 'lyr-page-thumbnails',
  imports: [TranslocoDirective, PageImage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './page-thumbnails.html',
  styleUrl: './page-thumbnails.scss',
})
export class PageThumbnails {
  readonly pages = input.required<readonly ManuscriptPage[]>();
}
