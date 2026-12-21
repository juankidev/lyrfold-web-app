import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { provideTranslocoMessageformat } from '@jsverse/transloco-messageformat';
import { beforeEach, describe, expect, it, MockInstance, vi } from 'vitest';

import { AuthUser } from '../../../../core/auth/auth-api';
import { AuthService } from '../../../../core/auth/auth.service';
import { ProfileApi } from '../../../../core/auth/profile-api';
import { FilePicker } from '../../../../shared/ui/file-picker/file-picker';
import { WelcomePage } from './welcome.page';
import { WelcomeStore } from './welcome.store';

const EN = {
  auth: {
    steps: { label: 'Step {current} of {total}' },
    welcome: {
      heading: 'Make it yours',
      lead: 'Add a photo and choose how your poems are signed. You can change both later.',
      photo: {
        add: 'Add a photo',
        change: 'Change photo',
        remove: 'Remove',
        caption: 'JPG or PNG. We will crop it to a circle.',
      },
      submit: 'Finish',
      submitting: 'Saving…',
      skip: 'Skip for now',
    },
    fields: {
      signature: { label: 'Sign my poems as', helper: 'This name closes your poems.' },
    },
    errors: {
      photo: {
        unsupportedType: 'That file is not a supported image.',
        tooLarge: 'That photo is larger than 5 MB.',
        uploadFailed: "We couldn't upload your photo.",
      },
      generic: 'Something went wrong. Please try again.',
      network: "We couldn't reach the server.",
    },
  },
};

const ADA: AuthUser = {
  id: 'u1',
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  firstName: 'Ada',
  lastName: 'Lovelace',
  signature: null,
};

const png = (name = 'me.png', type = 'image/png'): File => new File(['x'], name, { type });
const big = (file: File): File => Object.defineProperty(file, 'size', { value: 6 * 1024 * 1024 });

describe('WelcomePage', () => {
  let fixture: ComponentFixture<WelcomePage>;
  let el: HTMLElement;
  let store: WelcomeStore;
  let finish: MockInstance<WelcomeStore['finish']>;
  let navigateByUrl: ReturnType<typeof vi.fn>;
  const user = signal<AuthUser | null>(ADA);

  /** The page with its real store; only the boundary (auth service, API) is replaced. */
  async function setup(returnUrl?: string): Promise<void> {
    const auth = {
      enabled: true,
      user,
      updateProfile: vi.fn().mockResolvedValue(undefined),
      setAvatarUrl: vi.fn(),
    };
    await TestBed.configureTestingModule({
      imports: [
        WelcomePage,
        TranslocoTestingModule.forRoot({
          langs: { en: EN },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
        }),
      ],
      providers: [
        provideRouter([]),
        provideTranslocoMessageformat(),
        { provide: AuthService, useValue: auth },
        { provide: ProfileApi, useValue: { uploadAvatar: vi.fn() } },
      ],
    }).compileComponents();

    navigateByUrl = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(WelcomePage);
    store = fixture.debugElement.injector.get(WelcomeStore);
    finish = vi.spyOn(store, 'finish').mockResolvedValue(true);
    if (returnUrl !== undefined) fixture.componentRef.setInput('returnUrl', returnUrl);
    fixture.autoDetectChanges();
    await fixture.whenStable();
    el = fixture.nativeElement;
  }

  const buttons = (): HTMLButtonElement[] => Array.from(el.querySelectorAll('button'));
  const button = (text: string): HTMLButtonElement | undefined =>
    buttons().find((b) => b.textContent?.trim() === text);
  const signatureInput = (): HTMLInputElement => el.querySelector('input')!;
  const pick = (target: HTMLElement, files: File[]): void => {
    const picker = fixture.debugElement
      .queryAll((d) => d.injector.get(FilePicker, null) !== null)
      .find((d) => d.nativeElement === target)!;
    picker.injector.get(FilePicker).filesPicked.emit(files);
  };

  beforeEach(() => {
    user.set(ADA);
    URL.createObjectURL = () => 'blob:preview';
    URL.revokeObjectURL = () => undefined;
  });

  it('says it is the second of two steps, and what it is for', async () => {
    await setup();

    expect(el.querySelector('lyr-step-progress')!.textContent).toContain('Step 2 of 2');
    expect(el.querySelector('h1')!.textContent).toBe('Make it yours');
    expect(el.querySelector('.caption')!.textContent).toContain('JPG or PNG');
  });

  it('prefills the signature with the full name', async () => {
    await setup();

    expect(signatureInput().value).toBe('Ada Lovelace');
  });

  it('keeps a signature that was already chosen', async () => {
    user.set({ ...ADA, signature: 'A. A. Lovelace' });

    await setup();

    expect(signatureInput().value).toBe('A. A. Lovelace');
  });

  it('falls back to the single name of an older account', async () => {
    user.set({ ...ADA, firstName: null, lastName: null, name: 'Ada' });

    await setup();

    expect(signatureInput().value).toBe('Ada');
  });

  it('shows the initials until a photo is chosen, then the photo', async () => {
    await setup();
    expect(el.querySelector('.uploader .initials')!.textContent).toBe('AL');
    expect(el.querySelector('.uploader img')).toBeNull();

    pick(el.querySelector('.uploader-button')!, [png()]);
    await fixture.whenStable();

    expect(el.querySelector('.uploader img')!.getAttribute('src')).toBe('blob:preview');
    expect(el.querySelector('.uploader img')!.getAttribute('alt')).toBe('');
  });

  it('has an uploader button with a name, whose label follows the state', async () => {
    await setup();
    const uploader = el.querySelector<HTMLButtonElement>('.uploader-button')!;
    expect(uploader.getAttribute('aria-label')).toBe('Add a photo');

    pick(uploader, [png()]);
    await fixture.whenStable();

    expect(uploader.getAttribute('aria-label')).toBe('Change photo');
  });

  it('offers "Add a photo", then "Change photo" and "Remove" once there is one', async () => {
    await setup();
    expect(button('Add a photo')).toBeDefined();
    expect(button('Remove')).toBeUndefined();

    pick(button('Add a photo')!, [png()]);
    await fixture.whenStable();

    expect(button('Add a photo')).toBeUndefined();
    expect(button('Change photo')).toBeDefined();
    expect(button('Remove')).toBeDefined();
  });

  it('removes the chosen photo', async () => {
    await setup();
    pick(button('Add a photo')!, [png()]);
    await fixture.whenStable();

    button('Remove')!.click();
    await fixture.whenStable();

    expect(store.photo()).toBeNull();
    expect(button('Remove')).toBeUndefined();
    expect(el.querySelector('.uploader .initials')).not.toBeNull();
  });

  it('only accepts the supported image types in the chooser', async () => {
    await setup();
    const picker = fixture.debugElement
      .queryAll((d) => d.injector.get(FilePicker, null) !== null)[0]
      .injector.get(FilePicker);

    expect(picker.accept()).toBe('image/jpeg,image/png,image/webp');
  });

  it('announces why a photo was not accepted', async () => {
    await setup();

    pick(button('Add a photo')!, [png('huge.png')].map(big));
    await fixture.whenStable();

    expect(el.querySelector('.photo [role="alert"]')!.textContent).toBe(
      'That photo is larger than 5 MB.',
    );
  });

  describe('Finish', () => {
    it('saves the signature as typed and then opens the library', async () => {
      await setup();
      signatureInput().value = '  Ada L.  ';
      signatureInput().dispatchEvent(new Event('input'));

      el.querySelector('form')!.dispatchEvent(new Event('submit'));
      await fixture.whenStable();

      expect(finish).toHaveBeenCalledWith('  Ada L.  ');
      expect(navigateByUrl).toHaveBeenCalledWith('/');
    });

    it('goes back to where the person was heading', async () => {
      await setup('/poems/p1/editor');

      el.querySelector('form')!.dispatchEvent(new Event('submit'));
      await fixture.whenStable();

      expect(navigateByUrl).toHaveBeenCalledWith('/poems/p1/editor');
    });

    it.each(['https://evil.example/', '//evil.example', '/\\evil.example'])(
      'ignores an unsafe return address (%s)',
      async (returnUrl) => {
        await setup(returnUrl);

        el.querySelector('form')!.dispatchEvent(new Event('submit'));
        await fixture.whenStable();

        expect(navigateByUrl).toHaveBeenCalledWith('/');
      },
    );

    it('stays here, showing the error, when saving failed', async () => {
      await setup();
      finish.mockImplementation(async () => {
        store.failure.set('errors.photo.uploadFailed');
        return false;
      });

      el.querySelector('form')!.dispatchEvent(new Event('submit'));
      await fixture.whenStable();

      expect(navigateByUrl).not.toHaveBeenCalled();
      expect(el.querySelector('form [role="alert"]')!.textContent).toBe(
        "We couldn't upload your photo.",
      );
    });

    it('disables everything and says it is saving while it works', async () => {
      await setup();
      store.pending.set(true);
      await fixture.whenStable();

      expect(button('Saving…')!.disabled).toBe(true);
      expect(button('Skip for now')!.disabled).toBe(true);
      expect(button('Add a photo')!.disabled).toBe(true);
      expect(el.querySelector<HTMLButtonElement>('.uploader-button')!.disabled).toBe(true);
    });
  });

  describe('Skip for now', () => {
    it('goes straight on without saving anything', async () => {
      await setup('/poems/p1/editor');

      button('Skip for now')!.click();
      await fixture.whenStable();

      expect(finish).not.toHaveBeenCalled();
      expect(navigateByUrl).toHaveBeenCalledWith('/poems/p1/editor');
    });

    it('does not leave while a save is under way', async () => {
      await setup();
      store.pending.set(true);

      button('Skip for now')!.disabled = false;
      button('Skip for now')!.click();
      await fixture.whenStable();

      expect(navigateByUrl).not.toHaveBeenCalled();
    });
  });
});
