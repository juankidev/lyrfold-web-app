import { FormControl } from '@angular/forms';
import { describe, expect, it } from 'vitest';

import { AuthUser } from '../../../../core/auth/auth-api';
import {
  FIRST_NAME_MAX,
  isValidFullName,
  LAST_NAME_MAX,
  maxTrimmedLength,
  profileValuesOf,
  SIGNATURE_MAX,
} from './profile-rules';

const user = (patch: Partial<AuthUser> = {}): AuthUser => ({
  id: 'u1',
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  firstName: null,
  lastName: null,
  signature: null,
  ...patch,
});

describe('maxTrimmedLength', () => {
  it('accepts a value that fits once the spaces around it are ignored', () => {
    expect(maxTrimmedLength(5)(new FormControl('  abcde  '))).toBeNull();
  });

  it('rejects a value that is too long after trimming, with the limit', () => {
    expect(maxTrimmedLength(5)(new FormControl(' abcdef '))).toEqual({
      maxlength: { requiredLength: 5, actualLength: 6 },
    });
  });

  it('counts characters, not UTF-16 units', () => {
    expect(maxTrimmedLength(2)(new FormControl('🪶🪶'))).toBeNull();
  });
});

describe('isValidFullName', () => {
  it('accepts 1 to 161 characters', () => {
    expect(isValidFullName('A')).toBe(true);
    expect(isValidFullName('a'.repeat(FIRST_NAME_MAX) + ' ' + 'b'.repeat(LAST_NAME_MAX))).toBe(
      true,
    );
  });

  it('rejects an empty name and one past the limit', () => {
    expect(isValidFullName('')).toBe(false);
    expect(isValidFullName('a'.repeat(162))).toBe(false);
  });
});

describe('profileValuesOf', () => {
  it('uses the saved fields', () => {
    expect(
      profileValuesOf(
        user({ firstName: 'Ada', lastName: 'King', signature: 'A. King', name: 'Ada King' }),
      ),
    ).toEqual({ firstName: 'Ada', lastName: 'King', signature: 'A. King' });
  });

  it('splits the full name for accounts that have no separate names', () => {
    expect(profileValuesOf(user({ name: 'Ada Augusta King' }))).toEqual({
      firstName: 'Ada',
      lastName: 'Augusta King',
      signature: '',
    });
  });

  it('puts a single-word name in the first name', () => {
    expect(profileValuesOf(user({ name: 'Ada' }))).toEqual({
      firstName: 'Ada',
      lastName: '',
      signature: '',
    });
  });

  it('keeps what is set when only one of the names is', () => {
    expect(profileValuesOf(user({ firstName: 'Ada' }))).toEqual({
      firstName: 'Ada',
      lastName: '',
      signature: '',
    });
  });

  it('exposes the limits', () => {
    expect([FIRST_NAME_MAX, LAST_NAME_MAX, SIGNATURE_MAX]).toEqual([80, 80, 120]);
  });
});
