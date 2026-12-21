import { describe, expect, it } from 'vitest';

import {
  clampCrop,
  cropFromTurnedFrame,
  cropInTurnedFrame,
  FULL_CROP,
  isFullCrop,
  PageCrop,
} from './page-crop';

const CROP: PageCrop = { x: 0.1, y: 0.2, width: 0.3, height: 0.4 };

function close(actual: PageCrop, expected: PageCrop): void {
  expect(actual.x).toBeCloseTo(expected.x);
  expect(actual.y).toBeCloseTo(expected.y);
  expect(actual.width).toBeCloseTo(expected.width);
  expect(actual.height).toBeCloseTo(expected.height);
}

describe('page crop geometry', () => {
  it('leaves the crop alone when the photo is not turned', () => {
    expect(cropInTurnedFrame(CROP, 0)).toEqual(CROP);
    expect(cropInTurnedFrame(CROP, 360)).toEqual(CROP);
  });

  it('moves the corner of the crop with the photo when it is turned a quarter clockwise', () => {
    // The top-left corner of the photo goes to the top-right, so the crop swaps its sides.
    close(cropInTurnedFrame(CROP, 90), { x: 0.4, y: 0.1, width: 0.4, height: 0.3 });
  });

  it('turns half a round', () => {
    close(cropInTurnedFrame(CROP, 180), { x: 0.6, y: 0.4, width: 0.3, height: 0.4 });
  });

  it('turns three quarters', () => {
    close(cropInTurnedFrame(CROP, 270), { x: 0.2, y: 0.6, width: 0.4, height: 0.3 });
  });

  it.each([0, 90, 180, 270])(
    'gets the stored crop back from what was drawn at %i degrees',
    (rotation) => {
      close(cropFromTurnedFrame(cropInTurnedFrame(CROP, rotation), rotation), CROP);
    },
  );

  it('keeps a crop inside the photo, and not smaller than a tenth of each side', () => {
    expect(clampCrop({ x: -0.2, y: 0.9, width: 0.5, height: 0.5 })).toEqual({
      x: 0,
      y: 0.5,
      width: 0.5,
      height: 0.5,
    });
    expect(clampCrop({ x: 0.5, y: 0.5, width: 0.01, height: 2 })).toEqual({
      x: 0.5,
      y: 0,
      width: 0.1,
      height: 1,
    });
  });

  it('knows when a crop keeps the whole photo', () => {
    expect(isFullCrop(null)).toBe(true);
    expect(isFullCrop(FULL_CROP)).toBe(true);
    expect(isFullCrop(CROP)).toBe(false);
  });
});
