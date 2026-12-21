import { computed, inject, Injectable, signal } from '@angular/core';

import { API_CONFIG } from '../api/api-config';
import { AuthApi, AuthError, AuthUser } from './auth-api';

export type AuthStatus = 'loading' | 'signed-in' | 'signed-out';

/** A token this close to expiring is replaced before use, so a request never carries a dead one. */
const REFRESH_MARGIN_SECONDS = 60;

interface CachedToken {
  readonly value: string;
  readonly expiresAt: number; // epoch seconds
}

/** The `exp` claim of a JWT, in epoch seconds, or 0 when it cannot be read (always refresh). */
function expiryOf(token: string): number {
  try {
    const payload = token.split('.')[1] ?? '';
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    const exp = (JSON.parse(json) as { exp?: unknown }).exp;
    return typeof exp === 'number' ? exp : 0;
  } catch {
    return 0;
  }
}

/**
 * Who is using the app, and the token that proves it to the API. App-wide state: the router
 * guards, the HTTP interceptor and the header read it.
 *
 * With demo data (`useMock`) nobody signs in: `enabled` is false and the app behaves as if
 * someone always is.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(AuthApi);

  /** Whether sign-in applies at all. False with demo data. */
  readonly enabled = !inject(API_CONFIG).useMock;

  readonly status = signal<AuthStatus>(this.enabled ? 'loading' : 'signed-in');
  readonly user = signal<AuthUser | null>(null);
  readonly signedIn = computed(() => this.status() === 'signed-in');

  private token: CachedToken | null = null;
  private pendingToken: Promise<string | null> | null = null;

  /** Asks the auth service whether the browser already has a session. Never rejects. */
  async restore(): Promise<void> {
    if (!this.enabled) return;
    try {
      this.setUser(await this.api.session());
    } catch {
      // Cannot tell: ask the person to sign in rather than leave the app waiting.
      this.setUser(null);
    }
  }

  async signIn(email: string, password: string): Promise<void> {
    this.setUser(await this.api.signIn(email, password));
  }

  async signUp(name: string, email: string, password: string): Promise<void> {
    this.setUser(await this.api.signUp(name, email, password));
  }

  async signOut(): Promise<void> {
    try {
      await this.api.signOut();
    } catch {
      // The server could not be told; this browser still forgets the person.
    }
    this.setUser(null);
  }

  /** The API refused our token: the session is over. Sends the person back to sign in. */
  sessionExpired(): void {
    this.setUser(null);
  }

  /**
   * A token for the API, or null when nobody is signed in. Reused until it is about to expire;
   * requests made at the same time share one fetch.
   */
  async accessToken(): Promise<string | null> {
    if (!this.enabled || this.status() !== 'signed-in') return null;
    const now = Date.now() / 1000;
    if (this.token && this.token.expiresAt - now > REFRESH_MARGIN_SECONDS) return this.token.value;
    this.pendingToken ??= this.fetchToken().finally(() => (this.pendingToken = null));
    return this.pendingToken;
  }

  private async fetchToken(): Promise<string | null> {
    try {
      const value = await this.api.token();
      this.token = { value, expiresAt: expiryOf(value) };
      return value;
    } catch (error) {
      // No session behind the cookie any more. Anything else (network) is not our verdict.
      if (error instanceof AuthError && error.code !== null) this.setUser(null);
      return null;
    }
  }

  private setUser(user: AuthUser | null): void {
    this.token = null;
    this.user.set(user);
    this.status.set(user ? 'signed-in' : 'signed-out');
  }
}
