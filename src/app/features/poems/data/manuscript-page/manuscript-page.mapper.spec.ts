import { describe, expect, it } from 'vitest';

import { normalizeRotation, toCrop, toManuscriptPage } from './manuscript-page.mapper';

describe('normalizeRotation', () => {
  it.each([
    [0, 0],
    [90, 90],
    [270, 270],
    [360, 0],
    [450, 90],
    [-90, 270],
    [100, 90],
  ])('turns %s degrees into %s', (input, expected) => {
    expect(normalizeRotation(input)).toBe(expected);
  });
});

describe('toManuscriptPage', () => {
  it('maps the DTO to the frontend model', () => {
    expect(
      toManuscriptPage({
        id: 'a',
        poem_id: 'p',
        page_number: 2,
        original_image_url: '/x.jpg',
        created_at: '2026-12-05T00:00:00Z',
        rotation: 180,
      }),
    ).toEqual({ id: 'a', pageNumber: 2, imageUrl: '/x.jpg', rotation: 180, crop: null });
  });

  it('keeps a stored crop', () => {
    const page = toManuscriptPage({
      id: 'a',
      poem_id: 'p',
      page_number: 1,
      original_image_url: null,
      created_at: '',
      rotation: 0,
      crop: { x: 0.1, y: 0.1, width: 0.5, height: 0.5 },
    });

    expect(page.crop).toEqual({ x: 0.1, y: 0.1, width: 0.5, height: 0.5 });
  });
});

describe('toCrop', () => {
  it('ignores a missing, whole-photo or broken crop', () => {
    expect(toCrop(null)).toBeNull();
    expect(toCrop({ x: 0, y: 0, width: 1, height: 1 })).toBeNull();
    expect(toCrop({ x: NaN, y: 0, width: 1, height: 1 })).toBeNull();
  });

  it('pulls a crop that falls outside the photo back inside', () => {
    expect(toCrop({ x: 0.8, y: 0, width: 0.5, height: 0.5 })).toEqual({
      x: 0.5,
      y: 0,
      width: 0.5,
      height: 0.5,
    });
  });
});
