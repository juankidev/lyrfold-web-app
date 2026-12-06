import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost';

/**
 * Use on a native button or link: `<button lyrButton variant="secondary">`, `<a lyrButton routerLink="...">`.
 * Keeps native semantics and focus.
 */
@Component({
  // An attribute selector on purpose: the host stays a native <button> (semantics, focus, forms).
  // eslint-disable-next-line @angular-eslint/component-selector
  selector: 'button[lyrButton], a[lyrButton]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.data-variant]': 'variant()' },
  template: '<ng-content />',
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: var(--space-8);
      padding: var(--space-12) var(--space-24);
      border: 1px solid transparent;
      border-radius: var(--radius-md);
      font: 500 15px/1.4 var(--font-ui);
      text-decoration: none; /* when the host is a link */
      cursor: pointer;
    }
    :host([data-variant='primary']) {
      background: var(--color-accent-default);
      color: var(--color-text-on-accent);
    }
    :host([data-variant='primary']:hover:not(:disabled)) {
      background: var(--color-accent-hover);
    }
    :host([data-variant='secondary']) {
      border-color: var(--color-border-strong);
      background: var(--color-bg-surface);
      color: var(--color-text-primary);
    }
    :host([data-variant='ghost']) {
      background: transparent;
      color: var(--color-text-accent);
    }
    :host(:disabled) {
      opacity: 0.5;
      cursor: not-allowed;
    }
  `,
})
export class Button {
  readonly variant = input<ButtonVariant>('primary');
}
