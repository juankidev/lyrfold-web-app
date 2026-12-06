import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    // The transcription feature owns `poems/:id/review`, `processing` and `editor`. It has its own
    // prefix: a second parent with an empty path swallows `/` and renders nothing.
    path: 'poems',
    loadChildren: () =>
      import('./features/transcription/feature/transcription.routes').then(
        (m) => m.TRANSCRIPTION_ROUTES,
      ),
  },
  {
    // The poems feature owns the library (`/`), the create page and the capture screen.
    // `poems/new` and `poems/:id/manuscript` are not children of the route above, so the router moves on to this one.
    path: '',
    loadChildren: () =>
      import('./features/poems/feature/poems.routes').then((m) => m.POEMS_ROUTES),
  },
];
