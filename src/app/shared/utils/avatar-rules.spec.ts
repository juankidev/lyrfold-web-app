import { describe, expect, it } from 'vitest';

import { AVATAR_MAX_BYTES, avatarProblemFromCode, checkAvatar } from './avatar-rules';

describe('checkAvatar', () => {
  it.each(['image/jpeg', 'image/png', 'image/webp'])('accepts %s', (type) => {
    expect(checkAvatar({ type, size: 1000 })).toBeNull();
  });

  it.each(['application/pdf', 'image/gif', ''])('rejects the type %j', (type) => {
    expect(checkAvatar({ type, size: 1000 })).toBe('unsupportedType');
  });

  it('accepts exactly 5 MB and rejects one byte more', () => {
    expect(checkAvatar({ type: 'image/png', size: AVATAR_MAX_BYTES })).toBeNull();
    expect(checkAvatar({ type: 'image/png', size: AVATAR_MAX_BYTES + 1 })).toBe('tooLarge');
  });

  it('judges the type before the size', () => {
    expect(checkAvatar({ type: 'text/plain', size: AVATAR_MAX_BYTES + 1 })).toBe('unsupportedType');
  });
});

describe('avatarProblemFromCode', () => {
  it.each([
    ['IMAGE_TOO_LARGE', 'tooLarge'],
    ['IMAGE_TYPE_NOT_SUPPORTED', 'unsupportedType'],
    ['IMAGE_EMPTY', 'unsupportedType'],
    ['SOMETHING_NEW', 'uploadFailed'],
    [null, 'uploadFailed'],
  ])('maps %s to %s', (code, problem) => {
    expect(avatarProblemFromCode(code)).toBe(problem);
  });
});
