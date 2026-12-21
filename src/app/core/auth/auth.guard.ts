import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { returnTo } from './auth.interceptor';
import { AuthService } from './auth.service';

/** Everything in the app except the sign-in pages: a stranger is sent to sign in first. */
export const requireSignedIn: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  if (!auth.enabled || auth.status() === 'signed-in') return true;
  return inject(Router).createUrlTree(['/sign-in'], { queryParams: returnTo(state.url) });
};

/** The sign-in and sign-up pages: pointless for someone who is already in. */
export const requireGuest: CanActivateFn = () => {
  const auth = inject(AuthService);
  if (auth.enabled && auth.status() !== 'signed-in') return true;
  return inject(Router).createUrlTree(['/']);
};
