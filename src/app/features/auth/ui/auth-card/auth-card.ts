import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * The centered card the sign-in and sign-up pages share: heading, short lead, the form
 * (default slot) and a footer line with the link to the other page (`[footer]` slot).
 */
@Component({
  selector: 'lyr-auth-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './auth-card.html',
  styleUrl: './auth-card.scss',
})
export class AuthCard {
  readonly heading = input.required<string>();
  readonly lead = input('');
}
