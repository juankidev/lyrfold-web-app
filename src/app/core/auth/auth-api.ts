import { Injectable } from '@angular/core';
import { createAuthClient } from 'better-auth/client';
import { inferAdditionalFields, jwtClient } from 'better-auth/client/plugins';

export interface AuthUser {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  /** Extra profile fields. Null when never set (accounts made before they existed). */
  readonly firstName: string | null;
  readonly lastName: string | null;
  /** How the person signs their poems when they are exported. */
  readonly signature: string | null;
}

export interface SignUpInput {
  /** The full name, "First Last". */
  readonly name: string;
  readonly email: string;
  readonly password: string;
  readonly firstName: string;
  readonly lastName: string;
}

/** The profile fields a person can change after signing up. */
export interface ProfilePatch {
  readonly name?: string;
  readonly firstName?: string;
  readonly lastName?: string;
  readonly signature?: string;
}

interface SessionUser {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly firstName?: string | null;
  readonly lastName?: string | null;
  readonly signature?: string | null;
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
  private readonly client = createAuthClient({
    plugins: [
      jwtClient(),
      // The extra user fields the auth service defines (`lyrfold-auth/src/auth.ts`), so the
      // client types them on sign-up, update and the session.
      inferAdditionalFields({
        user: {
          firstName: { type: 'string', required: false },
          lastName: { type: 'string', required: false },
          signature: { type: 'string', required: false },
        },
      }),
    ],
  });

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

  async signUp(input: SignUpInput): Promise<AuthUser> {
    const { data, error } = await this.client.signUp.email({ ...input });
    if (error || !data) throw failure(error);
    return this.toUser(data.user);
  }

  /** Changes the signed-in person's profile fields. Only the fields given are touched. */
  async updateUser(patch: ProfilePatch): Promise<void> {
    const { error } = await this.client.updateUser({ ...patch });
    if (error) throw failure(error);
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

  /** Missing extra fields (an older account, an older auth service) count as null. */
  private toUser(user: SessionUser): AuthUser {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      firstName: user.firstName ?? null,
      lastName: user.lastName ?? null,
      signature: user.signature ?? null,
    };
  }
}
