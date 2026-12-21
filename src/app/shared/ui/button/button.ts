import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost';
export type ButtonSize = 'default' | 'large';

/**
 * Use on a native button or link: `<button lyrButton variant="secondary">`, `<a lyrButton routerLink="...">`.
 * Keeps native semantics and focus.
 */
@Component({
  // An attribute selector on purpose: the host stays a native <button> (semantics, focus, forms).
  // eslint-disable-next-line @angular-eslint/component-selector
  selector: 'button[lyrButton], a[lyrButton]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.data-variant]': 'variant()', '[attr.data-size]': 'size()' },
  templateUrl: './button.html',
  styleUrl: './button.scss',
})
export class Button {
  readonly variant = input<ButtonVariant>('primary');
  /** `large` is for a single, central call to action (for example an empty state). */
  readonly size = input<ButtonSize>('default');
}
