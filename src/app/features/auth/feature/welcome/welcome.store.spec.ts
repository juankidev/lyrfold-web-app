import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthError } from '../../../../core/auth/auth-api';
import { AuthService } from '../../../../core/auth/auth.service';
import { ProfileApi } from '../../../../core/auth/profile-api';
import { AVATAR_MAX_BYTES } from '../../../../shared/utils/avatar-rules';
import { WelcomeStore } from './welcome.store';

const png = (size = 1000): File => {
  const file = new File(['x'], 'me.png', { type: 'image/png' });
  Object.defineProperty(file, 'size', { value: size });
  return file;
};

describe('WelcomeStore', () => {
  let auth: {
    enabled: boolean;
    updateProfile: ReturnType<typeof vi.fn>;
    setAvatarUrl: ReturnType<typeof vi.fn>;
  };
  let profile: { uploadAvatar: ReturnType<typeof vi.fn> };
  let created: number;
  const revoked: string[] = [];

  function setup(enabled = true) {
    auth = {
      enabled,
      updateProfile: vi.fn().mockResolvedValue(undefined),
      setAvatarUrl: vi.fn(),
    };
    profile = { uploadAvatar: vi.fn().mockReturnValue(of('https://files.example/new.png')) };
    TestBed.configureTestingModule({
      providers: [
        WelcomeStore,
        { provide: AuthService, useValue: auth },
        { provide: ProfileApi, useValue: profile },
      ],
    });
    return TestBed.inject(WelcomeStore);
  }

  beforeEach(() => {
    created = 0;
    revoked.length = 0;
    URL.createObjectURL = () => `blob:preview-${++created}`;
    URL.revokeObjectURL = (url: string) => void revoked.push(url);
  });
  afterEach(() => TestBed.resetTestingModule());

  describe('choosing a photo', () => {
    it('keeps the file and previews it', () => {
      const store = setup();
      const file = png();

      store.choosePhoto([file]);

      expect(store.photo()).toBe(file);
      expect(store.previewUrl()).toBe('blob:preview-1');
      expect(store.photoProblem()).toBeNull();
    });

    it('takes only the first of several files', () => {
      const store = setup();
      const first = png();

      store.choosePhoto([first, png()]);

      expect(store.photo()).toBe(first);
    });

    it('rejects a file that is not a supported image, keeping the previous photo', () => {
      const store = setup();
      const good = png();
      store.choosePhoto([good]);

      store.choosePhoto([new File(['x'], 'cv.pdf', { type: 'application/pdf' })]);

      expect(store.photoProblem()).toBe('unsupportedType');
      expect(store.photo()).toBe(good);
      expect(revoked).toEqual([]);
    });

    it('rejects a file over 5 MB', () => {
      const store = setup();

      store.choosePhoto([png(AVATAR_MAX_BYTES + 1)]);

      expect(store.photoProblem()).toBe('tooLarge');
      expect(store.photo()).toBeNull();
    });

    it('clears the problem when a good file follows', () => {
      const store = setup();
      store.choosePhoto([png(AVATAR_MAX_BYTES + 1)]);

      store.choosePhoto([png()]);

      expect(store.photoProblem()).toBeNull();
    });

    it('frees the previous preview when the photo is replaced', () => {
      const store = setup();
      store.choosePhoto([png()]);

      store.choosePhoto([png()]);

      expect(revoked).toEqual(['blob:preview-1']);
      expect(store.previewUrl()).toBe('blob:preview-2');
    });

    it('does nothing when the chooser was closed without a file', () => {
      const store = setup();

      store.choosePhoto([]);

      expect(store.photo()).toBeNull();
      expect(store.photoProblem()).toBeNull();
    });
  });

  describe('removing the photo', () => {
    it('forgets it and frees the preview', () => {
      const store = setup();
      store.choosePhoto([png()]);

      store.removePhoto();

      expect(store.photo()).toBeNull();
      expect(store.previewUrl()).toBeNull();
      expect(revoked).toEqual(['blob:preview-1']);
    });
  });

  it('frees the preview when the page goes away', () => {
    const store = setup();
    store.choosePhoto([png()]);

    TestBed.resetTestingModule();

    expect(revoked).toEqual(['blob:preview-1']);
    expect(store.previewUrl()).toBeNull();
  });

  describe('finishing', () => {
    it('saves the signature, trimmed, and uploads the photo, in that order', async () => {
      const store = setup();
      const file = png();
      store.choosePhoto([file]);

      const done = await store.finish('  Ada Lovelace ');

      expect(done).toBe(true);
      expect(auth.updateProfile).toHaveBeenCalledWith({ signature: 'Ada Lovelace' });
      expect(profile.uploadAvatar).toHaveBeenCalledWith(file);
      expect(auth.updateProfile.mock.invocationCallOrder[0]).toBeLessThan(
        profile.uploadAvatar.mock.invocationCallOrder[0],
      );
      expect(auth.setAvatarUrl).toHaveBeenCalledWith('https://files.example/new.png');
      expect(store.pending()).toBe(false);
    });

    it('does not upload when there is no photo', async () => {
      const store = setup();

      expect(await store.finish('Ada')).toBe(true);

      expect(profile.uploadAvatar).not.toHaveBeenCalled();
      expect(auth.setAvatarUrl).not.toHaveBeenCalled();
    });

    it('leaves the signature alone when the field is empty', async () => {
      const store = setup();

      expect(await store.finish('   ')).toBe(true);

      expect(auth.updateProfile).not.toHaveBeenCalled();
    });

    it('makes no request for the photo with demo data', async () => {
      const store = setup(false);
      store.choosePhoto([png()]);

      expect(await store.finish('Ada')).toBe(true);

      expect(profile.uploadAvatar).not.toHaveBeenCalled();
    });

    it('is pending while it works, and ignores a second call', async () => {
      const store = setup();
      let release!: () => void;
      auth.updateProfile.mockReturnValue(new Promise<void>((resolve) => (release = resolve)));

      const first = store.finish('Ada');
      expect(store.pending()).toBe(true);
      expect(await store.finish('Ada')).toBe(false);
      release();
      await first;

      expect(auth.updateProfile).toHaveBeenCalledTimes(1);
      expect(store.pending()).toBe(false);
    });

    it.each([
      [new AuthError('UNAUTHORIZED'), 'errors.generic'],
      [new AuthError(null), 'errors.network'],
    ])('stops and says why when the signature cannot be saved (%#)', async (error, key) => {
      const store = setup();
      store.choosePhoto([png()]);
      auth.updateProfile.mockRejectedValue(error);

      expect(await store.finish('Ada')).toBe(false);

      expect(store.failure()).toBe(key);
      expect(profile.uploadAvatar).not.toHaveBeenCalled();
      expect(store.pending()).toBe(false);
    });

    const apiError = (code: string | null): Observable<never> =>
      throwError(
        () =>
          new HttpErrorResponse({
            status: 413,
            error: code ? { error: { code, message: 'Server says: nope' } } : null,
          }),
      );

    it.each([
      ['IMAGE_TOO_LARGE', 'errors.photo.tooLarge'],
      ['IMAGE_TYPE_NOT_SUPPORTED', 'errors.photo.unsupportedType'],
      ['SOMETHING_NEW', 'errors.photo.uploadFailed'],
      [null, 'errors.photo.uploadFailed'],
    ])('says why when the photo is refused (%s)', async (code, key) => {
      const store = setup();
      store.choosePhoto([png()]);
      profile.uploadAvatar.mockReturnValue(apiError(code));

      expect(await store.finish('Ada')).toBe(false);

      expect(store.failure()).toBe(key);
      expect(auth.setAvatarUrl).not.toHaveBeenCalled();
      expect(store.photo()).not.toBeNull();
    });

    it('can be retried after a failure, and the old failure goes away', async () => {
      const store = setup();
      store.choosePhoto([png()]);
      profile.uploadAvatar.mockReturnValueOnce(apiError(null));
      await store.finish('Ada');

      expect(await store.finish('Ada')).toBe(true);

      expect(store.failure()).toBeNull();
      expect(auth.setAvatarUrl).toHaveBeenCalledTimes(1);
    });
  });
});
