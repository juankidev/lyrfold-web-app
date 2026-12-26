import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { API_CONFIG } from '../api/api-config';
import { AuthApi, AuthError, AuthUser, ProfilePatch, SignUpInput } from './auth-api';
import { ProfileApi } from './profile-api';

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
  private readonly profile = inject(ProfileApi);

  /** Whether sign-in applies at all. False with demo data. */
  readonly enabled = !inject(API_CONFIG).useMock;

  readonly status = signal<AuthStatus>(this.enabled ? 'loading' : 'signed-in');
  readonly user = signal<AuthUser | null>(null);
  /** Link to the signed-in person's photo, or null (none, not loaded yet, or it failed to load). */
  readonly avatarUrl = signal<string | null>(null);
  readonly signedIn = computed(() => this.status() === 'signed-in');

  private token: CachedToken | null = null;
  private pendingToken: Promise<string | null> | null = null;

  /** Asks the auth service whether the browser already has a session. Never rejects. */
  async restore(): Promise<void> {
    if (!this.enabled) return;
    try {
      this.setUser(await this.api.session());
      void this.refreshProfile();
    } catch {
      // Cannot tell: ask the person to sign in rather than leave the app waiting.
      this.setUser(null);
    }
  }

  async signIn(email: string, password: string): Promise<void> {
    this.setUser(await this.api.signIn(email, password));
    void this.refreshProfile();
  }

  async signUp(input: SignUpInput): Promise<void> {
    this.setUser(await this.api.signUp(input));
    void this.refreshProfile();
  }

  /** Changes the profile fields in the auth service, then shows the change in `user`. */
  async updateProfile(patch: ProfilePatch): Promise<void> {
    if (!this.enabled) return;
    await this.api.updateUser(patch);
    this.user.update((user) => (user ? { ...user, ...patch } : user));
  }

  /** Replaces the photo and shows the new one. On a failure the current photo stays. */
  async uploadAvatar(image: File): Promise<void> {
    if (!this.enabled) return;
    this.avatarUrl.set(await firstValueFrom(this.profile.uploadAvatar(image)));
  }

  /** Deletes the photo; the initials show again. On a failure the current photo stays. */
  async removeAvatar(): Promise<void> {
    if (!this.enabled) return;
    await firstValueFrom(this.profile.removeAvatar());
    this.avatarUrl.set(null);
  }

  /** The photo changed (uploaded or removed). */
  setAvatarUrl(url: string | null): void {
    this.avatarUrl.set(url);
  }

  /**
   * Loads what the API knows about the person (the photo link). Best effort and never rejects: a
   * failure leaves the initials in place, and it must not hold up signing in. An answer that
   * arrives after the person changed or left is dropped.
   */
  async refreshProfile(): Promise<void> {
    if (!this.enabled) return;
    const id = this.user()?.id;
    if (!id) return;
    let url: string | null;
    try {
      url = await firstValueFrom(this.profile.avatarUrl());
    } catch {
      url = null;
    }
    if (this.user()?.id === id) this.avatarUrl.set(url);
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
    this.avatarUrl.set(null);
    this.user.set(user);
    this.status.set(user ? 'signed-in' : 'signed-out');
  }
}
