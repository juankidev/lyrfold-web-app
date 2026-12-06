import { InjectionToken } from '@angular/core';

export interface ApiConfig {
  /** Base URL of the backend, without trailing slash. */
  readonly baseUrl: string;
  /** Serve seeded in-memory data instead of calling the backend. Set to false once the API exists. */
  readonly useMock: boolean;
}

export const API_CONFIG = new InjectionToken<ApiConfig>('API_CONFIG');
