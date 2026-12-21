import { Routes } from '@angular/router';
import { Provider } from '@angular/core';
import { provideTranslocoScope } from '@jsverse/transloco';

import { SignInPage } from './sign-in/sign-in.page';
import { SignUpPage } from './sign-up/sign-up.page';

const authScope: Provider = provideTranslocoScope({
  scope: 'auth',
  loader: {
    en: () => import('../i18n/en.json'),
    es: () => import('../i18n/es.json'),
  },
});

/**
 * One path each, so the app routes can guard them and no empty-path parent competes with the
 * other features for `/`. Both load the same translation scope.
 */
export const SIGN_IN_ROUTES: Routes = [{ path: '', component: SignInPage, providers: [authScope] }];

export const SIGN_UP_ROUTES: Routes = [{ path: '', component: SignUpPage, providers: [authScope] }];
