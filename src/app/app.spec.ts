import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { provideTranslocoMessageformat } from '@jsverse/transloco-messageformat';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { App } from './app';
import { AuthUser } from './core/auth/auth-api';
import { AuthService, AuthStatus } from './core/auth/auth.service';

const EN = {
  app: { name: 'Lyrfold', skipToContent: 'Skip' },
  nav: { library: 'Library', newPoem: 'New poem' },
  language: { label: 'Language' },
  theme: { useLight: 'Light', useDark: 'Dark' },
  account: { signOut: 'Sign out', editProfile: 'Edit profile: {name}' },
};

const ADA: AuthUser = {
  id: 'u1',
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  firstName: 'Ada',
  lastName: 'Lovelace',
  signature: null,
};

describe('App header', () => {
  const status = signal<AuthStatus>('signed-in');
  const user = signal<AuthUser | null>(ADA);
  const avatarUrl = signal<string | null>(null);
  const signOut = vi.fn();
  let el: HTMLElement;
  let navigate: ReturnType<typeof vi.fn>;

  async function setup(enabled: boolean): Promise<ComponentFixture<App>> {
    signOut.mockImplementation(async () => {
      status.set('signed-out');
      user.set(null);
    });
    await TestBed.configureTestingModule({
      imports: [
        App,
        TranslocoTestingModule.forRoot({
          langs: { en: EN },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
        }),
      ],
      providers: [
        provideRouter([]),
        provideTranslocoMessageformat(),
        {
          provide: AuthService,
          useValue: {
            enabled,
            status,
            user,
            avatarUrl,
            signedIn: () => status() === 'signed-in',
            signOut,
          },
        },
      ],
    }).compileComponents();
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(App);
    fixture.autoDetectChanges();
    await fixture.whenStable();
    el = fixture.nativeElement;
    return fixture;
  }

  const signOutButton = (): HTMLButtonElement | undefined =>
    Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes('Sign out'));

  beforeEach(() => {
    status.set('signed-in');
    user.set(ADA);
    avatarUrl.set(null);
    signOut.mockReset();
  });

  it('shows who is signed in, and a sign-out button, with the library navigation', async () => {
    await setup(true);

    expect(el.querySelector('.account-name')!.textContent).toBe('Ada');
    expect(signOutButton()).toBeDefined();
    expect(el.querySelector('.nav-link')).not.toBeNull();
    expect(el.querySelector('.new-poem')).not.toBeNull();
  });

  it('links the account to the profile page, named for assistive technology', async () => {
    await setup(true);

    const link = el.querySelector('a.account')!;
    expect(link.getAttribute('href')).toBe('/profile');
    expect(link.getAttribute('aria-label')).toBe('Edit profile: Ada');
    expect(link.querySelector('lyr-avatar')).not.toBeNull();
    expect(signOutButton()).toBeDefined();
  });

  it('greets by first name, with the initials when there is no photo', async () => {
    await setup(true);

    expect(el.querySelector('.account lyr-avatar .initials')!.textContent).toBe('AL');
    expect(el.querySelector('.account img')).toBeNull();
  });

  it('shows the photo when there is one', async () => {
    avatarUrl.set('https://files.example/ada.png');

    await setup(true);

    expect(el.querySelector('.account img')!.getAttribute('src')).toBe(
      'https://files.example/ada.png',
    );
  });

  it('falls back to the full name for an account without a first name', async () => {
    user.set({ ...ADA, firstName: null, lastName: null });

    await setup(true);

    expect(el.querySelector('.account-name')!.textContent).toBe('Ada Lovelace');
  });

  it('falls back to the email when there is no name at all', async () => {
    user.set({ ...ADA, firstName: null, lastName: null, name: '' });

    await setup(true);

    expect(el.querySelector('.account-name')!.textContent).toBe('ada@example.com');
    expect(el.querySelector('.account .initials')!.textContent).toBe('A');
  });

  it('signs out and goes to the sign-in page', async () => {
    const fixture = await setup(true);

    signOutButton()!.click();
    await fixture.whenStable();

    expect(signOut).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith(['/sign-in']);
  });

  it('shows a stranger only the brand and the language switcher', async () => {
    status.set('signed-out');
    user.set(null);

    await setup(true);

    expect(signOutButton()).toBeUndefined();
    expect(el.querySelector('.account')).toBeNull();
    expect(el.querySelector('.nav-link')).toBeNull();
    expect(el.querySelector('.new-poem')).toBeNull();
    expect(el.querySelector('.brand')).not.toBeNull();
    expect(el.querySelector('lyr-language-switcher')).not.toBeNull();
  });

  it('is unchanged with demo data: no sign-out, full navigation', async () => {
    status.set('signed-in');
    user.set(null);

    await setup(false);

    expect(signOutButton()).toBeUndefined();
    expect(el.querySelector('.account')).toBeNull();
    expect(el.querySelector('.nav-link')).not.toBeNull();
    expect(el.querySelector('.new-poem')).not.toBeNull();
  });
});
