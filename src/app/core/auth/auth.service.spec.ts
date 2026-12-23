import { TestBed } from '@angular/core/testing';
import { Observable, of, Subject, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { API_CONFIG } from '../api/api-config';
import { AuthApi, AuthError, AuthUser, ProfilePatch } from './auth-api';
import { AuthService } from './auth.service';
import { ProfileApi } from './profile-api';

const ADA: AuthUser = {
  id: 'u1',
  name: 'Ada',
  email: 'ada@example.com',
  firstName: null,
  lastName: null,
  signature: null,
};
const SIGN_UP = {
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  password: 'secret-password',
  firstName: 'Ada',
  lastName: 'Lovelace',
};

/** A token whose `exp` claim is `secondsFromNow` away. Only the payload matters here. */
function tokenExpiringIn(secondsFromNow: number): string {
  const exp = Math.floor(Date.now() / 1000) + secondsFromNow;
  return `header.${btoa(JSON.stringify({ exp })).replace(/=+$/, '')}.signature`;
}

class FakeProfileApi extends ProfileApi {
  calls = 0;
  result: Observable<string | null> = of('https://files.example/ada.png');
  uploads: File[] = [];
  uploadResult: Observable<string> = of('https://files.example/uploaded.png');
  removals = 0;
  removeResult: Observable<void> = of(undefined);

  override uploadAvatar(image: File): Observable<string> {
    this.uploads.push(image);
    return this.uploadResult;
  }

  override removeAvatar(): Observable<void> {
    this.removals++;
    return this.removeResult;
  }

  override avatarUrl(): Observable<string | null> {
    this.calls++;
    return this.result;
  }
}

class FakeAuthApi extends AuthApi {
  session$: AuthUser | null | Error = null;
  signInResult: AuthUser | Error = ADA;
  signUpResult: AuthUser | Error = ADA;
  tokens: (string | Error)[] = [];
  tokenCalls = 0;
  signOutCalls = 0;
  signOutError: Error | null = null;
  updates: ProfilePatch[] = [];
  updateError: Error | null = null;

  override async session(): Promise<AuthUser | null> {
    if (this.session$ instanceof Error) throw this.session$;
    return this.session$;
  }
  override async signIn(): Promise<AuthUser> {
    if (this.signInResult instanceof Error) throw this.signInResult;
    return this.signInResult;
  }
  override async signUp(): Promise<AuthUser> {
    if (this.signUpResult instanceof Error) throw this.signUpResult;
    return this.signUpResult;
  }
  override async updateUser(patch: ProfilePatch): Promise<void> {
    if (this.updateError) throw this.updateError;
    this.updates.push(patch);
  }
  override async signOut(): Promise<void> {
    this.signOutCalls++;
    if (this.signOutError) throw this.signOutError;
  }
  override async token(): Promise<string> {
    this.tokenCalls++;
    const next = this.tokens.shift() ?? tokenExpiringIn(900);
    if (next instanceof Error) throw next;
    return next;
  }
}

function setup(useMock = false) {
  TestBed.configureTestingModule({
    providers: [
      { provide: API_CONFIG, useValue: { baseUrl: '/api/v1', useMock } },
      { provide: AuthApi, useClass: FakeAuthApi },
      { provide: ProfileApi, useClass: FakeProfileApi },
      AuthService,
    ],
  });
  return {
    auth: TestBed.inject(AuthService),
    api: TestBed.inject(AuthApi) as FakeAuthApi,
    profile: TestBed.inject(ProfileApi) as FakeProfileApi,
  };
}

describe('AuthService', () => {
  describe('restoring the session', () => {
    it('starts unknown, so a guard knows to wait', () => {
      const { auth } = setup();

      expect(auth.status()).toBe('loading');
    });

    it('is signed in when the server recognizes the session', async () => {
      const { auth, api } = setup();
      api.session$ = ADA;

      await auth.restore();

      expect(auth.status()).toBe('signed-in');
      expect(auth.user()).toEqual(ADA);
    });

    it('is signed out when there is no session', async () => {
      const { auth } = setup();

      await auth.restore();

      expect(auth.status()).toBe('signed-out');
      expect(auth.user()).toBeNull();
    });

    it('is signed out, not stuck loading, when the auth service cannot be reached', async () => {
      const { auth, api } = setup();
      api.session$ = new Error('network down');

      await auth.restore();

      expect(auth.status()).toBe('signed-out');
    });

    it('does nothing with demo data: nobody signs in', async () => {
      const { auth, api } = setup(true);
      const session = vi.spyOn(api, 'session');

      await auth.restore();

      expect(session).not.toHaveBeenCalled();
      expect(auth.enabled).toBe(false);
      expect(auth.status()).toBe('signed-in');
    });
  });

  describe('signing in and out', () => {
    it('signs in and remembers who', async () => {
      const { auth } = setup();

      await auth.signIn('ada@example.com', 'secret-password');

      expect(auth.status()).toBe('signed-in');
      expect(auth.user()).toEqual(ADA);
    });

    it('stays signed out and tells why when the credentials are wrong', async () => {
      const { auth, api } = setup();
      api.signInResult = new AuthError('INVALID_EMAIL_OR_PASSWORD');

      await expect(auth.signIn('ada@example.com', 'nope')).rejects.toMatchObject({
        code: 'INVALID_EMAIL_OR_PASSWORD',
      });

      expect(auth.status()).not.toBe('signed-in');
      expect(auth.user()).toBeNull();
    });

    it('signs up and is signed in right away', async () => {
      const { auth } = setup();

      await auth.signUp(SIGN_UP);

      expect(auth.user()).toEqual(ADA);
      expect(auth.status()).toBe('signed-in');
    });

    it('signs out', async () => {
      const { auth, api } = setup();
      await auth.signIn('ada@example.com', 'secret-password');

      await auth.signOut();

      expect(api.signOutCalls).toBe(1);
      expect(auth.status()).toBe('signed-out');
      expect(auth.user()).toBeNull();
    });

    it('signs out here even when the server cannot be told', async () => {
      const { auth, api } = setup();
      await auth.signIn('ada@example.com', 'secret-password');
      api.signOutError = new Error('network down');

      await auth.signOut();

      expect(auth.status()).toBe('signed-out');
    });
  });

  describe('the profile', () => {
    const AVATAR = 'https://files.example/ada.png';

    it('loads the photo link after restoring a session', async () => {
      const { auth, api } = setup();
      api.session$ = ADA;

      await auth.restore();

      await vi.waitFor(() => expect(auth.avatarUrl()).toBe(AVATAR));
    });

    it('loads the photo link after signing in and after signing up', async () => {
      const { auth, profile } = setup();

      await auth.signIn('ada@example.com', 'secret-password');
      await vi.waitFor(() => expect(auth.avatarUrl()).toBe(AVATAR));
      await auth.signOut();
      await auth.signUp(SIGN_UP);

      await vi.waitFor(() => expect(auth.avatarUrl()).toBe(AVATAR));
      expect(profile.calls).toBe(2);
    });

    it('is signed in even when the photo cannot be loaded', async () => {
      const { auth, profile } = setup();
      profile.result = throwError(() => new Error('API down'));

      await auth.signIn('ada@example.com', 'secret-password');
      await auth.refreshProfile();

      expect(auth.status()).toBe('signed-in');
      expect(auth.avatarUrl()).toBeNull();
    });

    it('does not wait for the photo before signing in', async () => {
      const { auth, profile } = setup();
      profile.result = new Subject<string | null>();

      await auth.signIn('ada@example.com', 'secret-password');

      expect(auth.status()).toBe('signed-in');
    });

    it('forgets the photo on sign out', async () => {
      const { auth } = setup();
      await auth.signIn('ada@example.com', 'secret-password');
      await auth.refreshProfile();

      await auth.signOut();

      expect(auth.avatarUrl()).toBeNull();
    });

    it('drops a photo link that arrives after the person left', async () => {
      const { auth, profile } = setup();
      const late = new Subject<string | null>();
      profile.result = late;
      await auth.signIn('ada@example.com', 'secret-password');

      await auth.signOut();
      late.next(AVATAR);
      late.complete();
      await new Promise((resolve) => setTimeout(resolve));

      expect(auth.avatarUrl()).toBeNull();
    });

    it('lets the screens set the photo link', () => {
      const { auth } = setup();

      auth.setAvatarUrl('https://files.example/new.png');

      expect(auth.avatarUrl()).toBe('https://files.example/new.png');
    });

    it('sends profile changes to the auth service and shows them in the user', async () => {
      const { auth, api } = setup();
      await auth.signIn('ada@example.com', 'secret-password');

      await auth.updateProfile({ signature: 'A. Lovelace' });

      expect(api.updates).toEqual([{ signature: 'A. Lovelace' }]);
      expect(auth.user()?.signature).toBe('A. Lovelace');
      expect(auth.user()?.email).toBe('ada@example.com');
    });

    it('keeps the user as it was when the change is refused', async () => {
      const { auth, api } = setup();
      await auth.signIn('ada@example.com', 'secret-password');
      api.updateError = new AuthError('UNAUTHORIZED');

      await expect(auth.updateProfile({ signature: 'X' })).rejects.toBeInstanceOf(AuthError);

      expect(auth.user()?.signature).toBeNull();
    });

    it('uploads a new photo and shows its link', async () => {
      const { auth, profile } = setup();
      await auth.signIn('ada@example.com', 'secret-password');
      const file = new File(['x'], 'me.png', { type: 'image/png' });

      await auth.uploadAvatar(file);

      expect(profile.uploads).toEqual([file]);
      expect(auth.avatarUrl()).toBe('https://files.example/uploaded.png');
    });

    it('keeps the current photo when the upload fails', async () => {
      const { auth, profile } = setup();
      await auth.signIn('ada@example.com', 'secret-password');
      await vi.waitFor(() => expect(auth.avatarUrl()).toBe(AVATAR));
      profile.uploadResult = throwError(() => new Error('too large'));

      await expect(auth.uploadAvatar(new File(['x'], 'me.png'))).rejects.toThrow('too large');

      expect(auth.avatarUrl()).toBe(AVATAR);
    });

    it('removes the photo and clears its link', async () => {
      const { auth, profile } = setup();
      await auth.signIn('ada@example.com', 'secret-password');
      await vi.waitFor(() => expect(auth.avatarUrl()).toBe(AVATAR));

      await auth.removeAvatar();

      expect(profile.removals).toBe(1);
      expect(auth.avatarUrl()).toBeNull();
    });

    it('keeps the photo when removing it fails', async () => {
      const { auth, profile } = setup();
      await auth.signIn('ada@example.com', 'secret-password');
      await vi.waitFor(() => expect(auth.avatarUrl()).toBe(AVATAR));
      profile.removeResult = throwError(() => new Error('boom'));

      await expect(auth.removeAvatar()).rejects.toThrow('boom');

      expect(auth.avatarUrl()).toBe(AVATAR);
    });

    it('does nothing with demo data: no request at all', async () => {
      const { auth, api, profile } = setup(true);

      await auth.refreshProfile();
      await auth.updateProfile({ signature: 'X' });
      await auth.uploadAvatar(new File(['x'], 'me.png'));
      await auth.removeAvatar();

      expect(profile.uploads).toEqual([]);
      expect(profile.removals).toBe(0);
      expect(profile.calls).toBe(0);
      expect(api.updates).toEqual([]);
      expect(auth.avatarUrl()).toBeNull();
    });
  });

  describe('the access token', () => {
    it('is fetched once and reused while it is valid', async () => {
      const { auth, api } = setup();
      await auth.signIn('ada@example.com', 'secret-password');

      const first = await auth.accessToken();
      const second = await auth.accessToken();

      expect(second).toBe(first);
      expect(api.tokenCalls).toBe(1);
    });

    it('is fetched again when it is about to expire', async () => {
      const { auth, api } = setup();
      await auth.signIn('ada@example.com', 'secret-password');
      const fresh = tokenExpiringIn(900);
      api.tokens = [tokenExpiringIn(20), fresh];

      await auth.accessToken();
      const second = await auth.accessToken();

      expect(api.tokenCalls).toBe(2);
      expect(second).toBe(fresh);
    });

    it('is asked for once when many requests need it at the same time', async () => {
      const { auth, api } = setup();
      await auth.signIn('ada@example.com', 'secret-password');

      await Promise.all([auth.accessToken(), auth.accessToken(), auth.accessToken()]);

      expect(api.tokenCalls).toBe(1);
    });

    it('is forgotten on sign out, so the next person never gets it', async () => {
      const { auth, api } = setup();
      await auth.signIn('ada@example.com', 'secret-password');
      await auth.accessToken();

      await auth.signOut();
      await auth.signIn('ada@example.com', 'secret-password');
      await auth.accessToken();

      expect(api.tokenCalls).toBe(2);
    });

    it('is null when nobody is signed in, without asking the server', async () => {
      const { auth, api } = setup();
      await auth.restore();

      expect(await auth.accessToken()).toBeNull();
      expect(api.tokenCalls).toBe(0);
    });

    it('is null with demo data', async () => {
      const { auth, api } = setup(true);

      expect(await auth.accessToken()).toBeNull();
      expect(api.tokenCalls).toBe(0);
    });

    it('signs out when the server no longer recognizes the session', async () => {
      const { auth, api } = setup();
      await auth.signIn('ada@example.com', 'secret-password');
      api.tokens = [new AuthError('UNAUTHORIZED')];

      expect(await auth.accessToken()).toBeNull();

      expect(auth.status()).toBe('signed-out');
    });
  });

  describe('when the API refuses the token', () => {
    it('signs the person out here, so the app asks them to sign in again', async () => {
      const { auth } = setup();
      await auth.signIn('ada@example.com', 'secret-password');

      auth.sessionExpired();

      expect(auth.status()).toBe('signed-out');
      expect(auth.user()).toBeNull();
    });
  });
});
