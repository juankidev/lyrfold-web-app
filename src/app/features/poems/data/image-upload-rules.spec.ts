import { describe, expect, it } from 'vitest';

import { checkImage, MAX_IMAGE_BYTES } from './image-upload-rules';

describe('checkImage', () => {
  it.each(['image/jpeg', 'image/png', 'image/webp'])('accepts %s', (type) => {
    expect(checkImage({ type, size: 1000 })).toBeNull();
  });

  it('rejects files that are not supported images', () => {
    expect(checkImage({ type: 'application/pdf', size: 1000 })).toBe('unsupportedType');
    expect(checkImage({ type: '', size: 1000 })).toBe('unsupportedType');
  });

  it('accepts a file exactly at the limit and rejects one byte over', () => {
    expect(checkImage({ type: 'image/png', size: MAX_IMAGE_BYTES })).toBeNull();
    expect(checkImage({ type: 'image/png', size: MAX_IMAGE_BYTES + 1 })).toBe('tooLarge');
  });

  it('reports the type before the size', () => {
    expect(checkImage({ type: 'text/plain', size: MAX_IMAGE_BYTES + 1 })).toBe('unsupportedType');
  });
});
