import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { provideTranslocoMessageformat } from '@jsverse/transloco-messageformat';
import { describe, expect, it, vi } from 'vitest';

import { AuthError } from '../../../../core/auth/auth-api';
import { AuthService } from '../../../../core/auth/auth.service';
import { SignUpPage } from './sign-up.page';

const EN = {
  auth: {
    signIn: {
      heading: 'Sign in',
      lead: 'Welcome back. Your poems are where you left them.',
      submit: 'Sign in',
      submitting: 'Signing in\u2026',
      noAccount: 'New to Lyrfold?',
      toSignUp: 'Create an account',
    },
    signUp: {
      heading: 'Create your account',
      lead: 'Keep your handwritten poems together and turn them into text you can edit.',
      submit: 'Create account',
      submitting: 'Creating your account\u2026',
      haveAccount: 'Already have an account?',
      toSignIn: 'Sign in',
    },
    fields: {
      name: {
        label: 'Name',
      },
      email: {
        label: 'Email',
      },
      password: {
        label: 'Password',
        helper: 'At least {min} characters.',
      },
    },
    errors: {
      name: {
        required: 'Enter your name.',
      },
      email: {
        required: 'Enter your email.',
        email: 'Enter a valid email, like name@example.com.',
      },
      password: {
        required: 'Enter your password.',
        minlength: 'Use at least {min} characters.',
        maxlength: 'Use no more than 128 characters.',
      },
      invalidCredentials: 'The email or password is not right. Check them and try again.',
      emailTaken: 'There is already an account with this email. Try signing in instead.',
      invalidEmail: 'Enter a valid email, like name@example.com.',
      passwordTooShort: 'That password is too short. Use at least 8 characters.',
      passwordTooLong: 'That password is too long. Use no more than 128 characters.',
      emailNotVerified: 'Verify your email before signing in.',
      network: "We couldn't reach the server. Check your connection and try again.",
      generic: 'Something went wrong. Please try again.',
    },
  },
};

function type(root: HTMLElement, label: string, value: string): void {
  const field = Array.from(root.querySelectorAll('lyr-text-field')).find((f) =>
    f.querySelector('label')?.textContent?.includes(label),
  )!;
  const input = field.querySelector('input')!;
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

describe('SignUpPage', () => {
  let fixture: ComponentFixture<SignUpPage>;
  let el: HTMLElement;
  let auth: { signUp: ReturnType<typeof vi.fn> };
  let navigateByUrl: ReturnType<typeof vi.fn>;

  async function setup(returnUrl?: string): Promise<void> {
    auth = { signUp: vi.fn().mockResolvedValue(undefined) };
    await TestBed.configureTestingModule({
      imports: [
        SignUpPage,
        TranslocoTestingModule.forRoot({
          langs: { en: EN },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
        }),
      ],
      providers: [
        provideRouter([]),
        provideTranslocoMessageformat(),
        { provide: AuthService, useValue: auth },
      ],
    }).compileComponents();

    navigateByUrl = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(SignUpPage);
    if (returnUrl !== undefined) fixture.componentRef.setInput('returnUrl', returnUrl);
    fixture.autoDetectChanges();
    await fixture.whenStable();
    el = fixture.nativeElement;
  }

  const submitButton = (): HTMLButtonElement => el.querySelector('button[type="submit"]')!;
  const alert = (): string | undefined =>
    el.querySelector<HTMLElement>('p[role="alert"].error')?.textContent?.trim();
  const fieldAlerts = (): string[] =>
    Array.from(el.querySelectorAll('lyr-text-field [role="alert"]')).map((a) =>
      a.textContent!.trim(),
    );

  async function submit(password = 'correct horse'): Promise<void> {
    type(el, 'Name', 'Ada');
    type(el, 'Email', 'ada@example.com');
    type(el, 'Password', password);
    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  }

  it('puts the cursor in the first field', async () => {
    await setup();

    expect(document.activeElement).toBe(el.querySelector('input'));
  });

  it('submits what was typed to the auth service and opens the library', async () => {
    await setup();

    await submit();

    expect(auth.signUp).toHaveBeenCalledWith(...['Ada', 'ada@example.com', 'correct horse']);
    expect(navigateByUrl).toHaveBeenCalledWith('/');
  });

  it('goes back to where the person was heading', async () => {
    await setup('/poems/p1/editor');

    await submit();

    expect(navigateByUrl).toHaveBeenCalledWith('/poems/p1/editor');
  });

  it.each(['https://evil.example/', '//evil.example', '/\\evil.example'])(
    'ignores an unsafe return address (%s)',
    async (returnUrl) => {
      await setup(returnUrl);

      await submit();

      expect(navigateByUrl).toHaveBeenCalledWith('/');
    },
  );

  it('does not call the auth service while the form is incomplete, and says what is missing', async () => {
    await setup();

    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    expect(auth.signUp).not.toHaveBeenCalled();
    expect(fieldAlerts().length).toBeGreaterThan(0);
    expect(el.querySelector('input[aria-invalid="true"]')).not.toBeNull();
  });

  it('rejects an email that is not an email', async () => {
    await setup();

    await submit();
    type(el, 'Email', 'not-an-email');
    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    expect(fieldAlerts()).toContain('Enter a valid email, like name@example.com.');
    expect(auth.signUp).toHaveBeenCalledTimes(1);
  });

  it('disables the button and says it is working while the request is pending', async () => {
    await setup();
    auth.signUp.mockReturnValue(new Promise(() => undefined));

    await submit();

    expect(submitButton().disabled).toBe(true);
    expect(submitButton().textContent).toContain('…');
    expect(navigateByUrl).not.toHaveBeenCalled();
  });

  it('does not send the form twice while a request is pending', async () => {
    await setup();
    auth.signUp.mockReturnValue(new Promise(() => undefined));

    await submit();
    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();

    expect(auth.signUp).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['INVALID_EMAIL_OR_PASSWORD', 'The email or password is not right. Check them and try again.'],
    ['USER_ALREADY_EXISTS', 'There is already an account with this email. Try signing in instead.'],
    ['SOMETHING_NEW', 'Something went wrong. Please try again.'],
    [null, "We couldn't reach the server. Check your connection and try again."],
  ])(
    'shows the translated message for the code %s, never the server text',
    async (code, message) => {
      await setup();
      auth.signUp.mockRejectedValue(new AuthError(code, 'Server says: nope'));

      await submit();

      expect(alert()).toBe(message);
      expect(el.textContent).not.toContain('Server says');
      expect(navigateByUrl).not.toHaveBeenCalled();
      expect(submitButton().disabled).toBe(false);
    },
  );

  it('clears the previous error when the person tries again', async () => {
    await setup();
    auth.signUp.mockRejectedValueOnce(new AuthError('INVALID_EMAIL_OR_PASSWORD'));
    await submit();
    expect(alert()).toBeDefined();

    await submit();

    expect(alert()).toBeUndefined();
    expect(navigateByUrl).toHaveBeenCalledWith('/');
  });

  it('links to the other page and carries the return address along', async () => {
    await setup('/poems/p1/editor');

    const link = el.querySelector<HTMLAnchorElement>('.footer a')!;

    expect(link.getAttribute('href')).toBe('/sign-in?returnUrl=%2Fpoems%2Fp1%2Feditor');
  });

  it('does not put an unsafe return address in the link', async () => {
    await setup('https://evil.example/');

    expect(el.querySelector('.footer a')!.getAttribute('href')).toBe('/sign-in');
  });

  it('labels every input and links the inputs to their labels', async () => {
    await setup();

    for (const input of Array.from(el.querySelectorAll('input'))) {
      expect(el.querySelector(`label[for="${input.id}"]`)).not.toBeNull();
    }
  });

  it.each([
    ['short', 'Use at least 8 characters.'],
    ['x'.repeat(129), 'Use no more than 128 characters.'],
  ])(
    'rejects a password of the wrong length without calling the service',
    async (password, message) => {
      await setup();

      await submit(password);

      expect(auth.signUp).not.toHaveBeenCalled();
      expect(fieldAlerts()).toContain(message);
    },
  );

  it('accepts the shortest and the longest password', async () => {
    await setup();

    await submit('x'.repeat(8));
    await submit('x'.repeat(128));

    expect(auth.signUp).toHaveBeenCalledTimes(2);
  });

  it('tells the person the password rule up front', async () => {
    await setup();

    expect(el.textContent).toContain('At least 8 characters.');
  });

  it('uses the right input types and autocomplete hints', async () => {
    await setup();
    const inputs = Array.from(el.querySelectorAll('input'));

    expect(inputs.map((i) => i.type)).toEqual(['text', 'email', 'password']);
    expect(inputs.map((i) => i.getAttribute('autocomplete'))).toEqual([
      'name',
      'email',
      'new-password',
    ]);
  });
});
