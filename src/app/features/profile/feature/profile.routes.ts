import { Routes } from '@angular/router';
import { provideTranslocoScope } from '@jsverse/transloco';

import { EditProfilePage } from './edit-profile/edit-profile.page';
import { EditProfileStore } from './edit-profile/edit-profile.store';

/** `/profile`. Needs a session, so the app routes guard it with `requireSignedIn`. */
export const PROFILE_ROUTES: Routes = [
  {
    path: '',
    component: EditProfilePage,
    providers: [
      EditProfileStore,
      provideTranslocoScope({
        scope: 'profile',
        loader: {
          en: () => import('../i18n/en.json'),
          es: () => import('../i18n/es.json'),
        },
      }),
    ],
  },
];
