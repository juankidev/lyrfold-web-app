import { inject } from '@angular/core';
import { Routes } from '@angular/router';
import { provideTranslocoScope } from '@jsverse/transloco';

import { API_CONFIG } from '../../../core/api/api-config';
import { InMemoryManuscriptPageClient } from '../data/manuscript-page/in-memory-manuscript-page.client';
import { InMemoryPoemClient } from '../data/poem/in-memory-poem.client';
import { ManuscriptPageClient } from '../data/manuscript-page/manuscript-page.client';
import { PoemClient } from '../data/poem/poem.client';
import { CreatePoemPage } from './create-poem/create-poem.page';
import { CreatePoemStore } from './create-poem/create-poem.store';
import { ManuscriptCapturePage } from './manuscript-capture/manuscript-capture.page';
import { ManuscriptCaptureStore } from './manuscript-capture/manuscript-capture.store';
import { PoemsLibraryPage } from './poems-library/poems-library.page';
import { PoemsLibraryStore } from './poems-library/poems-library.store';

/**
 * Translations and the client for this feature are provided once, by the parent route,
 * and lazy-loaded with it. Both pages share the same client, so with the in-memory
 * client a poem created here shows up in the library.
 */
export const POEMS_ROUTES: Routes = [
  {
    path: '',
    providers: [
      provideTranslocoScope({
        scope: 'poems',
        loader: {
          en: () => import('../i18n/en.json'),
          es: () => import('../i18n/es.json'),
        },
      }),
      {
        provide: PoemClient,
        useFactory: () =>
          inject(API_CONFIG).useMock ? new InMemoryPoemClient() : new PoemClient(),
      },
      {
        provide: ManuscriptPageClient,
        useFactory: () =>
          inject(API_CONFIG).useMock
            ? new InMemoryManuscriptPageClient()
            : new ManuscriptPageClient(),
      },
    ],
    children: [
      { path: '', pathMatch: 'full', component: PoemsLibraryPage, providers: [PoemsLibraryStore] },
      { path: 'poems/new', component: CreatePoemPage, providers: [CreatePoemStore] },
      {
        path: 'poems/:id/manuscript',
        component: ManuscriptCapturePage,
        providers: [ManuscriptCaptureStore],
      },
    ],
  },
];
