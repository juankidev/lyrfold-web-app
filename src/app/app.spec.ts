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
  account: { signedInAs: 'Signed in as {name}', signOut: 'Sign out' },
};

const ADA: AuthUser = { id: 'u1', name: 'Ada', email: 'ada@example.com' };

describe('App header', () => {
  const status = signal<AuthStatus>('signed-in');
  const user = signal<AuthUser | null>(ADA);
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
          useValue: { enabled, status, user, signedIn: () => status() === 'signed-in', signOut },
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
    signOut.mockReset();
  });

  it('shows who is signed in, and a sign-out button, with the library navigation', async () => {
    await setup(true);

    expect(el.querySelector('.account')!.textContent).toContain('Signed in as Ada');
    expect(signOutButton()).toBeDefined();
    expect(el.querySelector('.nav-link')).not.toBeNull();
    expect(el.querySelector('.new-poem')).not.toBeNull();
  });

  it('falls back to the email when the name is empty', async () => {
    user.set({ ...ADA, name: '' });

    await setup(true);

    expect(el.querySelector('.account')!.textContent).toContain('ada@example.com');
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
