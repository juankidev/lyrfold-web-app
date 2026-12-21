import { Injectable } from '@angular/core';
import { createAuthClient } from 'better-auth/client';
import { jwtClient } from 'better-auth/client/plugins';

export interface AuthUser {
  readonly id: string;
  readonly name: string;
  readonly email: string;
}

/**
 * A failed sign-in, sign-up or session call. `code` is the auth service's stable error code
 * (`INVALID_EMAIL_OR_PASSWORD`, ...), or null when there is none (network down). Screens
 * translate the code, never the service's message.
 */
export class AuthError extends Error {
  constructor(
    readonly code: string | null,
    message = code ?? 'Auth request failed',
  ) {
    super(message);
    this.name = 'AuthError';
  }
}

interface ClientError {
  code?: string;
  message?: string;
}

function failure(error: ClientError | null | undefined): AuthError {
  return new AuthError(error?.code ?? null, error?.message);
}

/**
 * The only place that talks to the auth service (Better Auth, served at `/api/auth` on the same
 * origin as the app, so its session cookie needs no CORS). Stateless; `AuthService` holds the
 * state. Tests replace this class.
 */
@Injectable({ providedIn: 'root' })
export class AuthApi {
  private readonly client = createAuthClient({ plugins: [jwtClient()] });

  async session(): Promise<AuthUser | null> {
    const { data, error } = await this.client.getSession();
    if (error) throw failure(error);
    return data ? this.toUser(data.user) : null;
  }

  async signIn(email: string, password: string): Promise<AuthUser> {
    const { data, error } = await this.client.signIn.email({ email, password });
    if (error || !data) throw failure(error);
    return this.toUser(data.user);
  }

  async signUp(name: string, email: string, password: string): Promise<AuthUser> {
    const { data, error } = await this.client.signUp.email({ name, email, password });
    if (error || !data) throw failure(error);
    return this.toUser(data.user);
  }

  async signOut(): Promise<void> {
    const { error } = await this.client.signOut();
    if (error) throw failure(error);
  }

  /** A short-lived token for the Lyrfold API, issued to the signed-in session. */
  async token(): Promise<string> {
    const { data, error } = await this.client.token();
    if (error || !data) throw failure(error);
    return data.token;
  }

  private toUser(user: { id: string; name: string; email: string }): AuthUser {
    return { id: user.id, name: user.name, email: user.email };
  }
}
