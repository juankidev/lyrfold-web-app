import { describe, expect, it } from 'vitest';

import { toManuscriptPage } from './review.mapper';

const base = {
  id: 'a',
  poem_id: 'p1',
  page_number: 1,
  original_image_url: '/a.jpg',
  created_at: '2026-12-05T00:00:00Z',
};

describe('toManuscriptPage (review)', () => {
  it('keeps the turn and the crop the user gave the page', () => {
    const page = toManuscriptPage({
      ...base,
      rotation: 90,
      crop: { x: 0.1, y: 0.1, width: 0.5, height: 0.5 },
    });

    expect(page.rotation).toBe(90);
    expect(page.crop).toEqual({ x: 0.1, y: 0.1, width: 0.5, height: 0.5 });
  });

  it('shows an untouched page as it is: no turn, no crop', () => {
    expect(toManuscriptPage(base)).toMatchObject({ rotation: 0, crop: null });
    expect(
      toManuscriptPage({ ...base, rotation: 450, crop: { x: 0, y: 0, width: 1, height: 1 } }),
    ).toMatchObject({
      rotation: 90,
      crop: null,
    });
  });
});
