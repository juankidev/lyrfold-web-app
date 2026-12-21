import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * The centered card the auth pages share: an optional step indicator (`[progress]` slot), heading,
 * short lead, the form (default slot) and a footer line with the link to the other page
 * (`[footer]` slot, left out when empty).
 */
@Component({
  selector: 'lyr-auth-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.data-heading]': 'headingSize()' },
  templateUrl: './auth-card.html',
  styleUrl: './auth-card.scss',
})
export class AuthCard {
  readonly heading = input.required<string>();
  readonly lead = input('');
  /** `compact` is for the steps of the sign-up flow, whose heading is smaller. */
  readonly headingSize = input<'default' | 'compact'>('default');
}
