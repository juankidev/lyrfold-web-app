import { ChangeDetectionStrategy, Component, ElementRef, computed, input, output, signal, viewChild } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';

import { Button } from '../../../shared/ui/button/button';
import { PageImage } from '../../../shared/ui/page-image/page-image';
import { ManuscriptPage } from '../data/transcription.model';
import { ManuscriptLightbox } from './manuscript-lightbox';

/**
 * The original manuscript: the active page on a stage, and a thumbnail per page.
 * The page can be opened full screen to read the handwriting up close.
 */
@Component({
  selector: 'lyr-manuscript-viewer',
  imports: [TranslocoDirective, Button, PageImage, ManuscriptLightbox],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="viewer" *transloco="let t; prefix: 'transcription'">
      @if (active(); as page) {
        <div class="stage">
          <button #opener type="button" class="paper" [attr.aria-label]="t('viewer.enlarge')" (click)="zoomed.set(true)">
            <lyr-page-image
              [src]="page.imageUrl"
              [alt]="t('viewer.pageAlt', { number: page.pageNumber })"
              [rotation]="page.rotation"
              [crop]="page.crop"
            />
          </button>
        </div>
        @if (page.imageUrl) {
          <button lyrButton variant="secondary" type="button" class="enlarge" (click)="zoomed.set(true)">
            {{ t('viewer.enlarge') }}
          </button>
        }
        @if (zoomed()) {
          <lyr-manuscript-lightbox [page]="page" (closed)="closeUp()" />
        }
        @if (pages().length > 1) {
          <ul class="thumbs" [attr.aria-label]="t('viewer.pages')">
            @for (p of pages(); track p.id) {
              <li>
                <button
                  type="button"
                  class="thumb"
                  [attr.aria-pressed]="p.id === page.id"
                  (click)="selected.emit(p.id)"
                >
                  <span class="thumb-paper">
                    @if (p.imageUrl) {
                      <lyr-page-image fit="cover" [src]="p.imageUrl" [rotation]="p.rotation" [crop]="p.crop" />
                    }
                  </span>
                  <span class="caption">{{ t('viewer.page', { number: p.pageNumber }) }}</span>
                </button>
              </li>
            }
          </ul>
        }
      } @else {
        <p class="empty">{{ t('viewer.empty') }}</p>
      }
    </div>
  `,
  styles: `
    .viewer {
      display: flex;
      flex-direction: column;
      gap: var(--space-16);
      min-height: 0;
    }
    .stage {
      display: flex;
      justify-content: center;
      padding: var(--space-16);
      border-radius: var(--radius-lg);
      background: var(--color-bg-sunken);
    }
    .paper {
      display: block;
      width: min(100%, 360px);
      aspect-ratio: 5 / 7;
      padding: 0;
      cursor: zoom-in;
      overflow: hidden;
      border: 1px solid var(--color-border-subtle);
      border-radius: var(--radius-sm);
      background: var(--color-bg-surface);
    }
    .paper:focus-visible {
      outline: 2px solid var(--color-focus-ring);
      outline-offset: 2px;
    }
    .enlarge {
      align-self: center;
    }
    .thumbs {
      display: flex;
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
    .thumb-paper {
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
    .thumb[aria-pressed='true'] .thumb-paper {
      border: 2px solid var(--color-accent-default);
    }
    .caption {
      font: 400 12px/1.5 var(--font-ui);
    }
    .empty {
      margin: 0;
      color: var(--color-text-secondary);
    }
  `,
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
