import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';

import { PageImage } from '../../../shared/ui/page-image/page-image';
import { ManuscriptPage } from '../data/poem.model';

/** One thumbnail per page; the active one is outlined. */
@Component({
  selector: 'lyr-page-strip',
  imports: [TranslocoDirective, PageImage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="strip" *transloco="let t; prefix: 'poems'" [attr.aria-label]="t('capture.pages')">
      @for (page of pages(); track page.id) {
        <li>
          <button
            type="button"
            class="thumb"
            [attr.aria-pressed]="page.id === activeId()"
            (click)="selected.emit(page.id)"
          >
            <span class="paper">
              @if (page.imageUrl) {
                <lyr-page-image fit="cover" [src]="page.imageUrl" [rotation]="page.rotation" [crop]="page.crop" />
              }
            </span>
            <span class="caption">{{ t('capture.page', { number: page.pageNumber }) }}</span>
          </button>
        </li>
      }
    </ul>
  `,
  styles: `
    .strip {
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
      padding: 0;
      border: 0;
      background: none;
      color: var(--color-text-secondary);
      cursor: pointer;
    }
    .thumb:focus-visible .paper {
      outline: 2px solid var(--color-focus-ring);
      outline-offset: 2px;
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
    .thumb[aria-pressed='true'] .paper {
      border: 2px solid var(--color-accent-default);
    }
    .caption {
      font: 400 12px/1.5 var(--font-ui);
    }
  `,
})
export class PageStrip {
  readonly pages = input.required<readonly ManuscriptPage[]>();
  readonly activeId = input<string | null>(null);
  readonly selected = output<string>();
}
