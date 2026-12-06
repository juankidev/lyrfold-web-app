import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';

import { PageCrop } from '../../../../shared/ui/page-image/page-crop';
import { PageImage } from '../../../../shared/ui/page-image/page-image';
import { ManuscriptPage } from '../../data/poem.model';

/**
 * The active page on a stage. The photo is turned and cropped with CSS only: the original is never changed.
 * With no page, whatever is projected inside is shown instead (the empty-state prompt).
 */
@Component({
  selector: 'lyr-page-preview',
  imports: [TranslocoDirective, PageImage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './page-preview.html',
  styleUrl: './page-preview.scss',
})
export class PagePreview {
  readonly page = input<ManuscriptPage | null>(null);
  /** A crop being tried out, shown instead of the saved one. `undefined` shows the saved crop.
   * (To try "no crop", pass a crop that keeps the whole photo.) */
  readonly crop = input<PageCrop | null | undefined>(undefined);
}
