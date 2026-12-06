import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';

import { routes } from './app.routes';
import { environment } from '../environments/environment';
import { API_CONFIG } from './core/api/api-config';
import { provideI18n } from './core/i18n/provide-i18n';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()), // route params arrive as component inputs
    provideI18n(),
    // Demo data in memory by default; `npm run start:api` swaps the environment to use the backend.
    { provide: API_CONFIG, useValue: { baseUrl: '/api/v1', useMock: environment.useMock } },
  ],
};
