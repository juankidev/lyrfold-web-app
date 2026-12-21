import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, from, switchMap, throwError } from 'rxjs';

import { API_CONFIG } from '../api/api-config';
import { AuthService } from './auth.service';

/**
 * Sends the sign-in token to the Lyrfold API, and only to it: the translations, the auth
 * service and any other site never see it.
 *
 * A 401 means the API no longer accepts the session (it ended, or the token was refused), so
 * the person goes back to sign in. The caller still gets the error.
 */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const { baseUrl } = inject(API_CONFIG);

  if (!auth.enabled || !request.url.startsWith(`${baseUrl}/`)) return next(request);

  return from(auth.accessToken()).pipe(
    switchMap((token) =>
      next(token ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : request),
    ),
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        auth.sessionExpired();
        void router.navigate(['/sign-in'], { queryParams: returnTo(router.url) });
      }
      return throwError(() => error);
    }),
  );
};

/** Where to come back to after signing in. Nothing for the library or the post-sign-up step. */
export function returnTo(url: string): { returnUrl: string } | undefined {
  const path = url.split('?')[0];
  return path === '/' || path === '/welcome' || path.startsWith('/sign-')
    ? undefined
    : { returnUrl: url };
}
