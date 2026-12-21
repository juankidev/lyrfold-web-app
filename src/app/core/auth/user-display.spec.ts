import { describe, expect, it } from 'vitest';

import { AuthUser } from './auth-api';
import { composeName, displayName, initialsOf } from './user-display';

const ADA: AuthUser = {
  id: 'u1',
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  firstName: 'Ada',
  lastName: 'Lovelace',
  signature: null,
};

describe('displayName', () => {
  it('prefers the first name', () => {
    expect(displayName(ADA)).toBe('Ada');
  });

  it('falls back to the full name for accounts made before first names existed', () => {
    expect(displayName({ ...ADA, firstName: null, lastName: null })).toBe('Ada Lovelace');
  });

  it('ignores blank names and falls back to the email', () => {
    expect(displayName({ ...ADA, firstName: '  ', name: '' })).toBe('ada@example.com');
  });
});

describe('initialsOf', () => {
  it('takes the first letter of the first and the last name, in capitals', () => {
    expect(initialsOf({ ...ADA, firstName: 'ada', lastName: 'lovelace' })).toBe('AL');
  });

  it('uses one letter when there is only a first name', () => {
    expect(initialsOf({ ...ADA, lastName: null })).toBe('A');
  });

  it('reads the full name when the separate names are missing', () => {
    const old = { ...ADA, firstName: null, lastName: null, name: 'Augusta Ada King' };
    expect(initialsOf(old)).toBe('AK');
  });

  it('uses the first letter of the email as a last resort', () => {
    const bare = { ...ADA, firstName: null, lastName: null, name: '' };
    expect(initialsOf(bare)).toBe('A');
  });

  it('keeps a letter with an accent whole', () => {
    expect(initialsOf({ ...ADA, firstName: 'Álvaro', lastName: 'Ñandú' })).toBe('ÁÑ');
  });
});

describe('composeName', () => {
  it('joins the trimmed parts with one space', () => {
    expect(composeName('  Ada ', ' Lovelace  ')).toBe('Ada Lovelace');
  });

  it('leaves no stray space when a part is blank', () => {
    expect(composeName('Ada', '   ')).toBe('Ada');
  });
});
