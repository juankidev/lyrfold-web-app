import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';

import { PageImage } from '../../../../shared/ui/page-image/page-image';
import { ManuscriptPage } from '../../data/poem.model';

/** One thumbnail per page; the active one is outlined. */
@Component({
  selector: 'lyr-page-strip',
  imports: [TranslocoDirective, PageImage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './page-strip.html',
  styleUrl: './page-strip.scss',
})
export class PageStrip {
  readonly pages = input.required<readonly ManuscriptPage[]>();
  readonly activeId = input<string | null>(null);
  readonly selected = output<string>();
}
