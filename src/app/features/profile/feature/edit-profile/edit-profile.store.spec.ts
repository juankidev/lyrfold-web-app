import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AuthError, AuthUser } from '../../../../core/auth/auth-api';
import { AuthService } from '../../../../core/auth/auth.service';
import { AVATAR_MAX_BYTES } from '../../../../shared/utils/avatar-rules';
import { EditProfileStore } from './edit-profile.store';

const ADA: AuthUser = {
  id: 'u1',
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  firstName: 'Ada',
  lastName: 'Lovelace',
  signature: null,
};

const png = (size = 1000): File => {
  const file = new File(['x'], 'me.png', { type: 'image/png' });
  Object.defineProperty(file, 'size', { value: size });
  return file;
};

const apiError = (code: string) =>
  new HttpErrorResponse({ status: 400, error: { error: { code } } });

describe('EditProfileStore', () => {
  function setup({ enabled = true, user = ADA as AuthUser | null } = {}) {
    const auth = {
      enabled,
      user: signal(user),
      avatarUrl: signal<string | null>(null),
      updateProfile: vi.fn().mockResolvedValue(undefined),
      uploadAvatar: vi.fn().mockResolvedValue(undefined),
      removeAvatar: vi.fn().mockResolvedValue(undefined),
    };
    TestBed.configureTestingModule({
      providers: [EditProfileStore, { provide: AuthService, useValue: auth }],
    });
    return { auth, store: TestBed.inject(EditProfileStore) };
  }
  afterEach(() => TestBed.resetTestingModule());

  describe('availability', () => {
    it('is available for someone signed in', () => {
      expect(setup().store.available()).toBe(true);
    });

    it('is not available with demo data, where nobody signs in', () => {
      expect(setup({ enabled: false, user: null }).store.available()).toBe(false);
    });
  });

  describe('starting values', () => {
    it('come from the signed-in person', () => {
      const { store } = setup({ user: { ...ADA, signature: 'A. Lovelace' } });

      expect(store.initial()).toEqual({
        firstName: 'Ada',
        lastName: 'Lovelace',
        signature: 'A. Lovelace',
      });
    });

    it('offer the initials for the photo placeholder', () => {
      expect(setup().store.initials()).toBe('AL');
    });
  });

  describe('saving', () => {
    it('sends trimmed names, the composed name and the signature', async () => {
      const { store, auth } = setup();

      const ok = await store.save({
        firstName: '  Ada ',
        lastName: ' Augusta King ',
        signature: ' A. King ',
      });

      expect(ok).toBe(true);
      expect(auth.updateProfile).toHaveBeenCalledWith({
        name: 'Ada Augusta King',
        firstName: 'Ada',
        lastName: 'Augusta King',
        signature: 'A. King',
      });
      expect(store.saved()).toBe(true);
      expect(store.failure()).toBeNull();
      expect(store.saving()).toBe(false);
    });

    it('is saving while the request runs', async () => {
      const { store, auth } = setup();
      let release!: () => void;
      auth.updateProfile.mockReturnValue(new Promise<void>((resolve) => (release = resolve)));

      const pending = store.save({ firstName: 'Ada', lastName: 'K', signature: '' });

      expect(store.saving()).toBe(true);
      release();
      await pending;
      expect(store.saving()).toBe(false);
    });

    it('ignores a second save while one is running', async () => {
      const { store, auth } = setup();
      auth.updateProfile.mockReturnValue(new Promise<void>(() => undefined));
      void store.save({ firstName: 'Ada', lastName: 'K', signature: '' });

      expect(await store.save({ firstName: 'Ada', lastName: 'K', signature: '' })).toBe(false);

      expect(auth.updateProfile).toHaveBeenCalledTimes(1);
    });

    it('does not send a name the auth service would refuse', async () => {
      const { store, auth } = setup();

      const ok = await store.save({
        firstName: 'a'.repeat(81),
        lastName: 'b'.repeat(81),
        signature: '',
      });

      expect(ok).toBe(false);
      expect(auth.updateProfile).not.toHaveBeenCalled();
      expect(store.failure()).toBe('errors.invalidName');
    });

    it('shows a translated message for the error code, not the server text', async () => {
      const { store, auth } = setup();
      auth.updateProfile.mockRejectedValue(new AuthError('INVALID_EMAIL', 'raw server text'));

      const ok = await store.save({ firstName: 'Ada', lastName: 'K', signature: '' });

      expect(ok).toBe(false);
      expect(store.failure()).toBe('errors.invalidEmail');
      expect(store.saved()).toBe(false);
    });

    it('says the server could not be reached when there is no answer', async () => {
      const { store, auth } = setup();
      auth.updateProfile.mockRejectedValue(new AuthError(null));

      await store.save({ firstName: 'Ada', lastName: 'K', signature: '' });

      expect(store.failure()).toBe('errors.network');
    });

    it('forgets the previous result when saving again', async () => {
      const { store, auth } = setup();
      auth.updateProfile.mockRejectedValueOnce(new AuthError('X'));
      await store.save({ firstName: 'Ada', lastName: 'K', signature: '' });

      await store.save({ firstName: 'Ada', lastName: 'K', signature: '' });

      expect(store.failure()).toBeNull();
      expect(store.saved()).toBe(true);
    });

    it('can clear the confirmation, for example once the person edits again', async () => {
      const { store } = setup();
      await store.save({ firstName: 'Ada', lastName: 'K', signature: '' });

      store.clearStatus();

      expect(store.saved()).toBe(false);
    });
  });

  describe('choosing a photo', () => {
    it('uploads it and confirms', async () => {
      const { store, auth } = setup();
      const file = png();

      await store.choosePhoto([file]);

      expect(auth.uploadAvatar).toHaveBeenCalledWith(file);
      expect(store.photoNotice()).toBe('photo.updated');
      expect(store.photoError()).toBeNull();
      expect(store.photoBusy()).toBe(false);
    });

    it('uploads only the first of several files', async () => {
      const { store, auth } = setup();
      const first = png();

      await store.choosePhoto([first, png()]);

      expect(auth.uploadAvatar).toHaveBeenCalledTimes(1);
      expect(auth.uploadAvatar).toHaveBeenCalledWith(first);
    });

    it('does nothing when no file was picked', async () => {
      const { store, auth } = setup();

      await store.choosePhoto([]);

      expect(auth.uploadAvatar).not.toHaveBeenCalled();
    });

    it('rejects a file that is not a supported image without uploading it', async () => {
      const { store, auth } = setup();

      await store.choosePhoto([new File(['x'], 'cv.pdf', { type: 'application/pdf' })]);

      expect(auth.uploadAvatar).not.toHaveBeenCalled();
      expect(store.photoError()).toBe('errors.photo.unsupportedType');
    });

    it('rejects a photo over the size limit without uploading it', async () => {
      const { store, auth } = setup();

      await store.choosePhoto([png(AVATAR_MAX_BYTES + 1)]);

      expect(auth.uploadAvatar).not.toHaveBeenCalled();
      expect(store.photoError()).toBe('errors.photo.tooLarge');
    });

    it('maps the API error code to a message', async () => {
      const { store, auth } = setup();
      auth.uploadAvatar.mockRejectedValue(apiError('IMAGE_TOO_LARGE'));

      await store.choosePhoto([png()]);

      expect(store.photoError()).toBe('errors.photo.tooLarge');
      expect(store.photoNotice()).toBeNull();
    });

    it('uses a plain failure message for any other error', async () => {
      const { store, auth } = setup();
      auth.uploadAvatar.mockRejectedValue(new Error('network'));

      await store.choosePhoto([png()]);

      expect(store.photoError()).toBe('errors.photo.uploadFailed');
    });

    it('is busy while uploading and ignores another pick', async () => {
      const { store, auth } = setup();
      auth.uploadAvatar.mockReturnValue(new Promise<void>(() => undefined));
      void store.choosePhoto([png()]);

      expect(store.photoBusy()).toBe(true);
      await store.choosePhoto([png()]);

      expect(auth.uploadAvatar).toHaveBeenCalledTimes(1);
    });
  });

  describe('removing the photo', () => {
    it('removes it and confirms', async () => {
      const { store, auth } = setup();

      await store.removePhoto();

      expect(auth.removeAvatar).toHaveBeenCalled();
      expect(store.photoNotice()).toBe('photo.removed');
      expect(store.photoBusy()).toBe(false);
    });

    it('says so when it fails', async () => {
      const { store, auth } = setup();
      auth.removeAvatar.mockRejectedValue(new Error('boom'));

      await store.removePhoto();

      expect(store.photoError()).toBe('errors.photo.removeFailed');
      expect(store.photoNotice()).toBeNull();
    });

    it('clears an earlier photo problem', async () => {
      const { store } = setup();
      await store.choosePhoto([new File(['x'], 'cv.pdf', { type: 'application/pdf' })]);

      await store.removePhoto();

      expect(store.photoError()).toBeNull();
    });
  });
});
