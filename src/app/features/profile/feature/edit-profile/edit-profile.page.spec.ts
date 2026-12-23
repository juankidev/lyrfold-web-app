import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { provideTranslocoMessageformat } from '@jsverse/transloco-messageformat';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthError, AuthUser } from '../../../../core/auth/auth-api';
import { AuthService } from '../../../../core/auth/auth.service';
import { FilePicker } from '../../../../shared/ui/file-picker/file-picker';
import { EditProfilePage } from './edit-profile.page';
import { EditProfileStore } from './edit-profile.store';

const EN = {
  profile: {
    back: 'Back to library',
    heading: 'Edit profile',
    lead: 'Change how Lyrfold greets you.',
    unavailable: 'No account while on demo data.',
    photo: {
      heading: 'Photo',
      add: 'Add a photo',
      change: 'Change photo',
      remove: 'Remove photo',
      caption: 'JPG, PNG or WebP.',
      updated: 'Photo updated.',
      removed: 'Photo removed.',
    },
    details: { heading: 'Your details' },
    fields: {
      firstName: { label: 'First name' },
      lastName: { label: 'Last name' },
      signature: { label: 'Sign my poems as', helper: 'Closes your poems.' },
    },
    submit: 'Save changes',
    submitting: 'Saving…',
    saved: 'Saved.',
    errors: {
      firstName: { required: 'Enter your first name.', maxlength: 'At most {max} characters.' },
      lastName: { required: 'Enter your last name.', maxlength: 'At most {max} characters.' },
      signature: { maxlength: 'At most {max} characters.' },
      network: 'Could not reach the server.',
      generic: 'Something went wrong.',
      photo: { tooLarge: 'Photo too large.', removeFailed: 'Could not remove.' },
    },
  },
};

const ADA: AuthUser = {
  id: 'u1',
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  firstName: 'Ada',
  lastName: 'Lovelace',
  signature: 'A. Lovelace',
};

describe('EditProfilePage', () => {
  let fixture: ComponentFixture<EditProfilePage>;
  let el: HTMLElement;
  let auth: {
    enabled: boolean;
    user: ReturnType<typeof signal<AuthUser | null>>;
    avatarUrl: ReturnType<typeof signal<string | null>>;
    updateProfile: ReturnType<typeof vi.fn>;
    uploadAvatar: ReturnType<typeof vi.fn>;
    removeAvatar: ReturnType<typeof vi.fn>;
  };

  async function setup({
    enabled = true,
    user = ADA as AuthUser | null,
    avatar = null as string | null,
  } = {}) {
    auth = {
      enabled,
      user: signal(user),
      avatarUrl: signal(avatar),
      updateProfile: vi.fn().mockResolvedValue(undefined),
      uploadAvatar: vi.fn().mockResolvedValue(undefined),
      removeAvatar: vi.fn().mockResolvedValue(undefined),
    };
    await TestBed.configureTestingModule({
      imports: [
        EditProfilePage,
        TranslocoTestingModule.forRoot({
          langs: { en: EN },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
        }),
      ],
      providers: [
        provideRouter([]),
        provideTranslocoMessageformat(),
        EditProfileStore,
        { provide: AuthService, useValue: auth },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(EditProfilePage);
    fixture.autoDetectChanges();
    await fixture.whenStable();
    el = fixture.nativeElement;
  }

  const inputs = (): HTMLInputElement[] => Array.from(el.querySelectorAll('input'));
  const [FIRST, SIGNATURE] = [0, 2];
  const type = async (index: number, value: string): Promise<void> => {
    const input = inputs()[index];
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  };
  const button = (text: string): HTMLButtonElement | undefined =>
    Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.trim() === text);
  const submit = async (): Promise<void> => {
    button('Save changes')!.click();
    await fixture.whenStable();
  };

  beforeEach(() => TestBed.resetTestingModule());

  it('starts with the saved names and signature', async () => {
    await setup();

    expect(el.querySelector('h1')!.textContent).toBe('Edit profile');
    expect(inputs().map((i) => i.value)).toEqual(['Ada', 'Lovelace', 'A. Lovelace']);
  });

  it('links back to the library', async () => {
    await setup();

    expect(el.querySelector('a.back')!.getAttribute('href')).toBe('/');
  });

  it('saves the edited values and confirms', async () => {
    await setup();

    await type(FIRST, ' Augusta ');
    await submit();

    expect(auth.updateProfile).toHaveBeenCalledWith({
      name: 'Augusta Lovelace',
      firstName: 'Augusta',
      lastName: 'Lovelace',
      signature: 'A. Lovelace',
    });
    expect(el.querySelector('[role="status"]')!.textContent).toContain('Saved.');
    expect(inputs()[FIRST].value).toBe('Augusta');
  });

  it('hides the confirmation once the person edits again', async () => {
    await setup();
    await submit();

    await type(SIGNATURE, 'Ada K.');

    expect(el.textContent).not.toContain('Saved.');
  });

  it('asks for both names before sending anything', async () => {
    await setup();

    await type(FIRST, '   ');
    await submit();

    expect(auth.updateProfile).not.toHaveBeenCalled();
    expect(el.textContent).toContain('Enter your first name.');
  });

  it('refuses a signature past the limit, counting characters after trimming', async () => {
    await setup();

    await type(SIGNATURE, 'x'.repeat(121));
    await submit();

    expect(auth.updateProfile).not.toHaveBeenCalled();
    expect(el.textContent).toContain('At most 120 characters.');
  });

  it('accepts a signature of exactly 120 characters', async () => {
    await setup();

    await type(SIGNATURE, ` ${'x'.repeat(120)} `);
    await submit();

    expect(auth.updateProfile).toHaveBeenCalled();
  });

  it('shows a translated message when the server refuses', async () => {
    await setup();
    auth.updateProfile.mockRejectedValue(new AuthError(null));

    await submit();

    expect(el.querySelector('[role="alert"]')!.textContent).toContain(
      'Could not reach the server.',
    );
    expect(el.textContent).not.toContain('Saved.');
  });

  it('disables saving while the request runs', async () => {
    await setup();
    auth.updateProfile.mockReturnValue(new Promise<void>(() => undefined));

    button('Save changes')!.click();
    await fixture.whenStable();

    expect(button('Saving…')!.disabled).toBe(true);
  });

  describe('the photo', () => {
    const picker = (): FilePicker =>
      fixture.debugElement
        .queryAll((d) => d.injector.get(FilePicker, null) !== null)[0]
        .injector.get(FilePicker);

    it('offers to add one when there is none, and no way to remove it', async () => {
      await setup();

      expect(button('Add a photo')).toBeTruthy();
      expect(button('Remove photo')).toBeUndefined();
    });

    it('offers to change or remove the current one', async () => {
      await setup({ avatar: 'https://files.example/ada.png' });

      expect(button('Change photo')).toBeTruthy();
      expect(button('Remove photo')).toBeTruthy();
    });

    it('uploads the picked photo and confirms', async () => {
      await setup();
      const file = new File(['x'], 'me.png', { type: 'image/png' });

      picker().filesPicked.emit([file]);
      await fixture.whenStable();

      expect(auth.uploadAvatar).toHaveBeenCalledWith(file);
      expect(el.textContent).toContain('Photo updated.');
    });

    it('explains a photo that is too large, without uploading it', async () => {
      await setup();
      const file = new File(['x'], 'me.png', { type: 'image/png' });
      Object.defineProperty(file, 'size', { value: 6 * 1024 * 1024 });

      picker().filesPicked.emit([file]);
      await fixture.whenStable();

      expect(auth.uploadAvatar).not.toHaveBeenCalled();
      expect(el.querySelector('[role="alert"]')!.textContent).toContain('Photo too large.');
    });

    it('removes the photo and confirms', async () => {
      await setup({ avatar: 'https://files.example/ada.png' });

      button('Remove photo')!.click();
      await fixture.whenStable();

      expect(auth.removeAvatar).toHaveBeenCalled();
      expect(el.textContent).toContain('Photo removed.');
    });
  });

  it('explains that there is nothing to edit with demo data', async () => {
    await setup({ enabled: false, user: null });

    expect(el.textContent).toContain('No account while on demo data.');
    expect(el.querySelector('form')).toBeNull();
  });
});
