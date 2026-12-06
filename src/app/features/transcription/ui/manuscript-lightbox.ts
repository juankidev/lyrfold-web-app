import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';

import { Button } from '../../../shared/ui/button/button';
import { PageImage } from '../../../shared/ui/page-image/page-image';
import { ManuscriptPage } from '../data/transcription.model';

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 5;
export const ZOOM_STEP = 0.5;
/** Zoom a double click jumps to, so a word can be read without hunting for the + button. */
export const CLOSE_UP = 3;

const FOCUSABLE = 'button:not(:disabled), [tabindex]:not([tabindex="-1"])';

/**
 * The manuscript page filling the screen, to read the handwriting up close: zoom with the
 * buttons or the keyboard, drag (or scroll) to move around. The photo is never changed.
 */
@Component({
  selector: 'lyr-manuscript-lightbox',
  imports: [TranslocoDirective, Button, PageImage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- The backdrop click is a mouse shortcut: keyboard users close with Esc or the button. -->
    <div class="backdrop" role="presentation" (click)="closed.emit()" *transloco="let t; prefix: 'transcription'">
      <div
        class="dialog"
        role="dialog"
        aria-modal="true"
        tabindex="-1"
        [attr.aria-label]="t('viewer.closeUpTitle', { number: page().pageNumber })"
        (click)="$event.stopPropagation()"
        (keydown)="onKey($event)"
      >
        <div class="toolbar" role="toolbar" [attr.aria-label]="t('viewer.zoomTools')">
          <button lyrButton variant="secondary" type="button" [disabled]="!canZoomOut()" [attr.aria-label]="t('viewer.zoomOut')" (click)="zoomBy(-1)">−</button>
          <span class="level" role="status">{{ percent() }}%</span>
          <button lyrButton variant="secondary" type="button" [disabled]="!canZoomIn()" [attr.aria-label]="t('viewer.zoomIn')" (click)="zoomBy(1)">+</button>
          <button lyrButton variant="ghost" type="button" [disabled]="zoom() === 1" (click)="reset()">{{ t('viewer.fit') }}</button>
          <span class="spacer"></span>
          <button #close lyrButton variant="primary" type="button" (click)="closed.emit()">{{ t('viewer.close') }}</button>
        </div>

        <div
          #canvas
          class="canvas"
          tabindex="0"
          [class.zoomed]="zoom() > 1"
          [attr.aria-label]="t('viewer.canvas')"
          (dblclick)="toggle()"
          (pointerdown)="dragStart($event)"
          (pointermove)="dragMove($event)"
          (pointerup)="dragEnd()"
          (pointercancel)="dragEnd()"
        >
          <div class="zoom" [style.width.%]="zoom() * 100" [style.height.%]="zoom() * 100">
            <lyr-page-image
              [src]="page().imageUrl"
              [alt]="t('viewer.pageAlt', { number: page().pageNumber })"
              [rotation]="page().rotation"
              [crop]="page().crop"
            />
          </div>
        </div>
        <p class="tip">{{ t('viewer.tip') }}</p>
      </div>
    </div>
  `,
  styles: `
    .backdrop {
      position: fixed;
      inset: 0;
      z-index: 1000;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: var(--space-16);
      background: color-mix(in srgb, var(--color-text-primary) 72%, transparent);
    }
    .dialog {
      display: flex;
      flex-direction: column;
      gap: var(--space-12);
      width: min(100%, 1100px);
      max-height: 100%;
      padding: var(--space-16);
      border-radius: var(--radius-lg);
      background: var(--color-bg-surface);
    }
    .toolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-8);
    }
    .spacer {
      flex: 1;
    }
    .level {
      min-width: 4ch;
      text-align: center;
      font: 500 14px/1.5 var(--font-ui);
      color: var(--color-text-secondary);
    }
    .canvas {
      height: min(72dvh, 900px);
      overflow: auto;
      border-radius: var(--radius-md);
      background: var(--color-bg-sunken);
      touch-action: pan-x pan-y;
      cursor: zoom-in;
    }
    .canvas.zoomed {
      cursor: grab;
    }
    .canvas.zoomed:active {
      cursor: grabbing;
    }
    .canvas:focus-visible {
      outline: 2px solid var(--color-focus-ring);
      outline-offset: 2px;
    }
    .zoom {
      min-width: 100%;
      min-height: 100%;
    }
    .tip {
      margin: 0;
      color: var(--color-text-secondary);
      font: 400 14px/1.5 var(--font-ui);
    }
  `,
})
export class ManuscriptLightbox {
  readonly page = input.required<ManuscriptPage>();
  readonly closed = output<void>();

  protected readonly zoom = signal(MIN_ZOOM);
  protected readonly percent = computed(() => Math.round(this.zoom() * 100));
  protected readonly canZoomIn = computed(() => this.zoom() < MAX_ZOOM);
  protected readonly canZoomOut = computed(() => this.zoom() > MIN_ZOOM);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly closeButton = viewChild('close', { read: ElementRef<HTMLButtonElement> });
  private readonly canvas = viewChild('canvas', { read: ElementRef<HTMLElement> });

  private drag: { x: number; y: number; left: number; top: number } | null = null;

  constructor() {
    // Keyboard users land inside the dialog, on a button that is safe to press. The button is
    // drawn once the translations are ready, so wait for it instead of assuming it exists.
    effect(() => this.closeButton()?.nativeElement.focus());
  }

  protected zoomBy(direction: 1 | -1): void {
    this.zoom.update((z) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z + direction * ZOOM_STEP)));
  }

  protected reset(): void {
    this.zoom.set(MIN_ZOOM);
  }

  protected toggle(): void {
    this.zoom.set(this.zoom() > MIN_ZOOM ? MIN_ZOOM : CLOSE_UP);
  }

  protected onKey(event: KeyboardEvent): void {
    switch (event.key) {
      case 'Escape':
        event.stopPropagation();
        this.closed.emit();
        break;
      case '+':
      case '=':
        this.zoomBy(1);
        break;
      case '-':
        this.zoomBy(-1);
        break;
      case '0':
        this.reset();
        break;
      case 'Tab':
        this.keepFocusInside(event);
        break;
    }
  }

  /** Tab wraps around inside the dialog instead of reaching the page behind it. */
  private keepFocusInside(event: KeyboardEvent): void {
    const items = Array.from(this.host.nativeElement.querySelectorAll<HTMLElement>(FOCUSABLE));
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  protected dragStart(event: PointerEvent): void {
    const canvas = this.canvas()?.nativeElement;
    if (!canvas || this.zoom() === MIN_ZOOM || event.pointerType === 'touch') return;
    this.drag = { x: event.clientX, y: event.clientY, left: canvas.scrollLeft, top: canvas.scrollTop };
    canvas.setPointerCapture?.(event.pointerId);
  }

  protected dragMove(event: PointerEvent): void {
    const canvas = this.canvas()?.nativeElement;
    if (!this.drag || !canvas) return;
    canvas.scrollLeft = this.drag.left - (event.clientX - this.drag.x);
    canvas.scrollTop = this.drag.top - (event.clientY - this.drag.y);
  }

  protected dragEnd(): void {
    this.drag = null;
  }
}
