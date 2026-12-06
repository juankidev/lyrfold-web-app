import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';

import { PageCrop } from '../../../shared/ui/page-image/page-crop';
import { PageImage } from '../../../shared/ui/page-image/page-image';
import { ManuscriptPage } from '../data/poem.model';

/**
 * The active page on a stage. The photo is turned and cropped with CSS only: the original is never changed.
 * With no page, whatever is projected inside is shown instead (the empty-state prompt).
 */
@Component({
  selector: 'lyr-page-preview',
  imports: [TranslocoDirective, PageImage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="stage" *transloco="let t; prefix: 'poems'">
      @if (page(); as p) {
        <div class="frame">
          <lyr-page-image
            [src]="p.imageUrl"
            [alt]="t('capture.pageAlt', { number: p.pageNumber })"
            [rotation]="p.rotation"
            [crop]="crop() ?? p.crop"
          />
        </div>
      } @else {
        <div class="empty"><ng-content /></div>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
    .stage {
      display: flex;
      align-items: center;
      justify-content: center;
      height: 533px;
      overflow: hidden;
      border-radius: var(--radius-lg);
      background: var(--color-bg-sunken);
    }
    .frame {
      width: calc(100% - 32px);
      height: calc(100% - 32px);
    }
    .empty {
      padding: var(--space-24);
      text-align: center;
      color: var(--color-text-secondary);
    }
    @media (max-width: 640px) {
      .stage {
        height: 325px;
      }
    }
  `,
})
export class PagePreview {
  readonly page = input<ManuscriptPage | null>(null);
  /** A crop being tried out, shown instead of the saved one. `undefined` shows the saved crop.
   * (To try "no crop", pass a crop that keeps the whole photo.) */
  readonly crop = input<PageCrop | null | undefined>(undefined);
}
