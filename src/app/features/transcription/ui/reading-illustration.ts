import { ChangeDetectionStrategy, Component } from '@angular/core';

/** A manuscript page with a soft band sweeping over it, while it is being read. Decorative only. */
@Component({
  selector: 'lyr-reading-illustration',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: `
    <div class="page">
      @for (width of inks; track $index) {
        <span class="ink" [style.width.%]="width"></span>
      }
      <span class="band"></span>
    </div>
  `,
  styles: `
    :host {
      display: block;
      width: 200px;
      aspect-ratio: 200 / 260;
    }
    .page {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: 26px;
      box-sizing: border-box;
      width: 100%;
      height: 100%;
      overflow: hidden;
      padding: 34px 16px 0;
      border: 1px solid var(--color-border-subtle);
      border-radius: var(--radius-sm);
      background: var(--color-bg-surface);
    }
    .ink {
      display: block;
      height: 2px;
      border-radius: 1px;
      background: var(--color-text-secondary);
      opacity: 0.6;
      box-shadow: 0 8px 0 -0.5px var(--color-border-subtle);
    }
    .band {
      position: absolute;
      inset-inline: 0;
      top: 0;
      height: 20%;
      background: var(--color-bg-accent-subtle);
      opacity: 0.8;
      animation: sweep 2.6s ease-in-out infinite alternate;
    }
    @keyframes sweep {
      from {
        transform: translateY(40%);
      }
      to {
        transform: translateY(380%);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .band {
        animation: none;
        transform: translateY(150%);
      }
    }
    @media (max-width: 640px) {
      :host {
        width: 150px;
      }
      .page {
        gap: 20px;
        padding: 26px 12px 0;
      }
    }
  `,
})
export class ReadingIllustration {
  /** Width of each line of ink, as a percentage of the page. */
  protected readonly inks = [78, 62, 70, 45, 0, 74, 58, 66, 40, 72];
}
