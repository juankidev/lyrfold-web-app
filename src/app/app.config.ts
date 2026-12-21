import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import {
  provideRouter,
  withComponentInputBinding,
  withNavigationErrorHandler,
} from '@angular/router';

import { routes } from './app.routes';
import { environment } from '../environments/environment';
import { API_CONFIG } from './core/api/api-config';
import { authInterceptor } from './core/auth/auth.interceptor';
import { AuthService } from './core/auth/auth.service';
import { provideI18n } from './core/i18n/provide-i18n';
import { reloadOnStaleChunk } from './core/navigation/reload-on-stale-chunk';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      withComponentInputBinding(), // route params arrive as component inputs
      // A tab left open across a release cannot load the new chunk names: open the address again.
      withNavigationErrorHandler(
        (navigation) => void reloadOnStaleChunk(navigation.error, navigation.url),
      ),
    ),
    // The one HttpClient of the app (translations included). The interceptor adds the sign-in
    // token to requests to the Lyrfold API only.
    provideHttpClient(withInterceptors([authInterceptor])),
    provideI18n(),
    // Ask the auth service for an existing session before the first navigation, so the guards
    // already know who is there. With demo data this does nothing.
    provideAppInitializer(() => inject(AuthService).restore()),
    // Demo data in memory by default; `npm run start:api` swaps the environment to use the backend.
    { provide: API_CONFIG, useValue: { baseUrl: '/api/v1', useMock: environment.useMock } },
  ],
};
