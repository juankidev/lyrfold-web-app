import { Routes } from '@angular/router';

import { requireGuest, requireSignedIn } from './core/auth/auth.guard';

export const routes: Routes = [
  {
    // The sign-in pages are the only routes open to strangers. Each has its own path (not a
    // shared empty-path parent) so they cannot swallow `/`. A signed-in person is sent to the library.
    path: 'sign-in',
    canActivate: [requireGuest],
    loadChildren: () => import('./features/auth/feature/auth.routes').then((m) => m.SIGN_IN_ROUTES),
  },
  {
    path: 'sign-up',
    canActivate: [requireGuest],
    loadChildren: () => import('./features/auth/feature/auth.routes').then((m) => m.SIGN_UP_ROUTES),
  },
  {
    // Step 2 of sign-up. It needs the new session, so it is not for strangers (and not requireGuest:
    // the person is already signed in by then).
    path: 'welcome',
    canActivate: [requireSignedIn],
    loadChildren: () => import('./features/auth/feature/auth.routes').then((m) => m.WELCOME_ROUTES),
  },
  {
    // The profile feature owns `profile`. Like the others it has its own prefix, ahead of the `''` catch-all.
    path: 'profile',
    canActivate: [requireSignedIn],
    loadChildren: () =>
      import('./features/profile/feature/profile.routes').then((m) => m.PROFILE_ROUTES),
  },
  {
    // The transcription feature owns `poems/:id/review`, `processing` and `editor`. It has its own
    // prefix: a second parent with an empty path swallows `/` and renders nothing.
    path: 'poems',
    canActivate: [requireSignedIn],
    loadChildren: () =>
      import('./features/transcription/feature/transcription.routes').then(
        (m) => m.TRANSCRIPTION_ROUTES,
      ),
  },
  {
    // The poems feature owns the library (`/`), the create page and the capture screen.
    // `poems/new` and `poems/:id/manuscript` are not children of the route above, so the router moves on to this one.
    // The guard runs again for each of those URLs: it sits on the parent that matched them.
    path: '',
    canActivate: [requireSignedIn],
    loadChildren: () => import('./features/poems/feature/poems.routes').then((m) => m.POEMS_ROUTES),
  },
];
