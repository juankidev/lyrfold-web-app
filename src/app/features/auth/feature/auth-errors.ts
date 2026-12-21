import { AbstractControl } from '@angular/forms';

import { AuthError } from '../../../core/auth/auth-api';

/** Server error codes (Better Auth) the pages have a message for. Anything else gets the generic one. */
const SERVER_ERRORS: ReadonlyMap<string, string> = new Map([
  ['INVALID_EMAIL_OR_PASSWORD', 'invalidCredentials'],
  ['USER_ALREADY_EXISTS', 'emailTaken'],
  ['USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL', 'emailTaken'],
  ['INVALID_EMAIL', 'invalidEmail'],
  ['PASSWORD_TOO_SHORT', 'passwordTooShort'],
  ['PASSWORD_TOO_LONG', 'passwordTooLong'],
  ['EMAIL_NOT_VERIFIED', 'emailNotVerified'],
]);

/** Translation key (inside the `auth` scope) for a failed sign-in or sign-up. Never the server's text. */
export function authErrorKey(error: unknown): string {
  if (error instanceof AuthError) {
    // No code at all: the request never got an answer.
    if (error.code === null) return 'errors.network';
    return `errors.${SERVER_ERRORS.get(error.code) ?? 'generic'}`;
  }
  return 'errors.generic';
}

/**
 * Translation key for the first problem of a form field, or null while the field is fine or
 * has not been visited yet (a field is judged after it was left, or after a submit attempt).
 */
export function fieldErrorKey(
  field: string,
  control: AbstractControl,
  submitted: boolean,
): string | null {
  if (!control.invalid || !(control.touched || submitted)) return null;
  const rule = Object.keys(control.errors ?? {})[0];
  return rule ? `errors.${field}.${rule}` : null;
}
