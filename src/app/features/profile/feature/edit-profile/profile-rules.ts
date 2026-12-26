import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

import { AuthUser } from '../../../../core/auth/auth-api';

/** The auth service's limits (`lyrfold-auth/src/auth.ts`), all measured after trimming. */
export const FIRST_NAME_MAX = 80;
export const LAST_NAME_MAX = 80;
export const SIGNATURE_MAX = 120;
/** The composed "First Last" name: Better Auth's required `name` field. */
export const FULL_NAME_MAX = 161;

export interface ProfileValues {
  readonly firstName: string;
  readonly lastName: string;
  readonly signature: string;
}

/** Like `Validators.maxLength`, but ignores the spaces around the value, as the server does. */
export function maxTrimmedLength(max: number): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value: unknown = control.value;
    if (typeof value !== 'string') return null;
    const length = Array.from(value.trim()).length;
    return length > max ? { maxlength: { requiredLength: max, actualLength: length } } : null;
  };
}

/** Whether the composed name is one the auth service accepts (1 to 161 characters). */
export function isValidFullName(name: string): boolean {
  const length = Array.from(name).length;
  return length >= 1 && length <= FULL_NAME_MAX;
}

/**
 * What the form starts with. Accounts made before the separate names existed only have `name`:
 * the first word becomes the first name and the rest the last name.
 */
export function profileValuesOf(user: AuthUser): ProfileValues {
  let firstName = user.firstName ?? '';
  let lastName = user.lastName ?? '';
  if (!firstName.trim() && !lastName.trim()) {
    const [first = '', ...rest] = user.name.trim().split(/\s+/);
    firstName = first;
    lastName = rest.join(' ');
  }
  return { firstName, lastName, signature: user.signature ?? '' };
}
