import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';

import { PageImage } from '../../../shared/ui/page-image/page-image';
import { ManuscriptPage } from '../data/transcription.model';

/** A small, read-only preview of each page of the original manuscript. */
@Component({
  selector: 'lyr-page-thumbnails',
  imports: [TranslocoDirective, PageImage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="thumbs" *transloco="let t; prefix: 'transcription'" [attr.aria-label]="t('viewer.pages')">
      @for (page of pages(); track page.id) {
        <li class="thumb">
          <span class="paper">
            @if (page.imageUrl) {
              <lyr-page-image
                fit="cover"
                [src]="page.imageUrl"
                [alt]="t('viewer.pageAlt', { number: page.pageNumber })"
                [rotation]="page.rotation"
                [crop]="page.crop"
              />
            }
          </span>
          <span class="caption">{{ t('viewer.page', { number: page.pageNumber }) }}</span>
        </li>
      }
    </ul>
  `,
  styles: `
    .thumbs {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-16);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .thumb {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--space-8);
      color: var(--color-text-secondary);
    }
    .paper {
      display: block;
      width: 96px;
      height: 128px;
      overflow: hidden;
      border: 1px solid var(--color-border-subtle);
      border-radius: var(--radius-sm);
      background:
        repeating-linear-gradient(to bottom, transparent 0 11px, var(--color-border-subtle) 11px 12px),
        var(--color-bg-surface);
    }
    .caption {
      font: 400 12px/1.5 var(--font-ui);
    }
  `,
})
export class PageThumbnails {
  readonly pages = input.required<readonly ManuscriptPage[]>();
}
