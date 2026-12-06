import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type BadgeTone = 'neutral' | 'warning' | 'success' | 'outline';

/** Small pill with a text label. Status is always text, never color alone. */
@Component({
  selector: 'lyr-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.data-tone]': 'tone()' },
  template: '<ng-content />',
  styles: `
    :host {
      display: inline-block;
      flex: none; /* never squeezed by a flex parent */
      white-space: nowrap;
      padding: 2px var(--space-8);
      border-radius: var(--radius-full);
      font: 500 12px/1.5 var(--font-ui);
    }
    :host([data-tone='success']) {
      background: var(--color-status-success-bg);
      color: var(--color-status-success);
    }
    :host([data-tone='warning']) {
      background: var(--color-status-warning-bg);
      color: var(--color-status-warning);
    }
    :host([data-tone='neutral']) {
      background: var(--color-bg-sunken);
      color: var(--color-text-secondary);
    }
    :host([data-tone='outline']) {
      border: 1px solid var(--color-border-strong);
      color: var(--color-text-secondary);
    }
  `,
})
export class Badge {
  readonly tone = input<BadgeTone>('neutral');
}
