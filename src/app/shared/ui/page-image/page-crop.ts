/**
 * The part of a page photo to show, as fractions (0 to 1) of the photo as it was taken,
 * before any turning. The original photo is never changed: the crop is only a way to look at it.
 */
export interface PageCrop {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export const FULL_CROP: PageCrop = { x: 0, y: 0, width: 1, height: 1 };

/** The smallest side a crop may have, so it never collapses into nothing. */
export const MIN_CROP_SIDE = 0.1;

function turns(rotation: number): 0 | 1 | 2 | 3 {
  return (((Math.round(rotation / 90) % 4) + 4) % 4) as 0 | 1 | 2 | 3;
}

/** The same crop, seen on the photo after it was turned clockwise by `rotation` degrees. */
export function cropInTurnedFrame(crop: PageCrop, rotation: number): PageCrop {
  const { x, y, width: w, height: h } = crop;
  switch (turns(rotation)) {
    case 1:
      return { x: 1 - y - h, y: x, width: h, height: w };
    case 2:
      return { x: 1 - x - w, y: 1 - y - h, width: w, height: h };
    case 3:
      return { x: y, y: 1 - x - w, width: h, height: w };
    default:
      return crop;
  }
}

/** The opposite of `cropInTurnedFrame`: a crop drawn on the turned photo, as it is stored. */
export function cropFromTurnedFrame(crop: PageCrop, rotation: number): PageCrop {
  const { x, y, width: w, height: h } = crop;
  switch (turns(rotation)) {
    case 1:
      return { x: y, y: 1 - x - w, width: h, height: w };
    case 2:
      return { x: 1 - x - w, y: 1 - y - h, width: w, height: h };
    case 3:
      return { x: 1 - y - h, y: x, width: h, height: w };
    default:
      return crop;
  }
}

/** Keeps a crop inside the photo and at least `MIN_CROP_SIDE` on each side. */
export function clampCrop(crop: PageCrop): PageCrop {
  const width = Math.min(Math.max(crop.width, MIN_CROP_SIDE), 1);
  const height = Math.min(Math.max(crop.height, MIN_CROP_SIDE), 1);
  return {
    x: Math.min(Math.max(crop.x, 0), 1 - width),
    y: Math.min(Math.max(crop.y, 0), 1 - height),
    width,
    height,
  };
}

/** True when the crop shows the whole photo, so there is nothing to keep. */
export function isFullCrop(crop: PageCrop | null): boolean {
  return (
    !crop || (crop.x <= 0.001 && crop.y <= 0.001 && crop.width >= 0.999 && crop.height >= 0.999)
  );
}
