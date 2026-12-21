import { FormControl, Validators } from '@angular/forms';
import { describe, expect, it } from 'vitest';

import { AuthError } from '../../../core/auth/auth-api';
import { authErrorKey, fieldErrorKey } from './auth-errors';

describe('authErrorKey', () => {
  it.each([
    ['INVALID_EMAIL_OR_PASSWORD', 'errors.invalidCredentials'],
    ['USER_ALREADY_EXISTS', 'errors.emailTaken'],
    ['USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL', 'errors.emailTaken'],
    ['INVALID_EMAIL', 'errors.invalidEmail'],
    ['PASSWORD_TOO_SHORT', 'errors.passwordTooShort'],
    ['PASSWORD_TOO_LONG', 'errors.passwordTooLong'],
    ['EMAIL_NOT_VERIFIED', 'errors.emailNotVerified'],
  ])('maps %s to %s', (code, key) => {
    expect(authErrorKey(new AuthError(code))).toBe(key);
  });

  it('falls back to a generic message for a code it does not know', () => {
    expect(authErrorKey(new AuthError('SOMETHING_NEW'))).toBe('errors.generic');
    expect(authErrorKey(new AuthError('constructor'))).toBe('errors.generic');
  });

  it('says the service could not be reached when there is no code', () => {
    expect(authErrorKey(new AuthError(null))).toBe('errors.network');
  });

  it('uses the generic message for anything that is not an auth error', () => {
    expect(authErrorKey(new Error('boom'))).toBe('errors.generic');
  });
});

describe('fieldErrorKey', () => {
  const required = () =>
    new FormControl('', { nonNullable: true, validators: Validators.required });

  it('stays quiet for a field nobody has visited', () => {
    expect(fieldErrorKey('email', required(), false)).toBeNull();
  });

  it('names the broken rule once the field was left', () => {
    const control = required();
    control.markAsTouched();

    expect(fieldErrorKey('email', control, false)).toBe('errors.email.required');
  });

  it('names the broken rule after a submit attempt even if the field was never visited', () => {
    expect(fieldErrorKey('password', required(), true)).toBe('errors.password.required');
  });

  it('stays quiet for a valid field', () => {
    const control = required();
    control.setValue('ada@example.com');
    control.markAsTouched();

    expect(fieldErrorKey('email', control, true)).toBeNull();
  });
});
