import { clampCrop, isFullCrop, PageCrop } from '../../../../shared/ui/page-image/page-crop';
import { CropDto, ManuscriptPageDto, PoemDetailDto } from '../poem.dto';
import { ManuscriptPage, PageRotation, PoemDetail } from '../poem.model';

/** Snaps any angle to the nearest quarter turn, so a bad value never reaches a CSS transform. */
export function normalizeRotation(degrees: number): PageRotation {
  const turns = Math.round(degrees / 90);
  return ((((turns % 4) + 4) % 4) * 90) as PageRotation;
}

/** A crop that keeps the whole photo, or a bad one, is no crop. */
export function toCrop(dto: CropDto | null | undefined): PageCrop | null {
  if (!dto || ![dto.x, dto.y, dto.width, dto.height].every(Number.isFinite)) return null;
  const crop = clampCrop(dto);
  return isFullCrop(crop) ? null : crop;
}

export function toManuscriptPage(dto: ManuscriptPageDto): ManuscriptPage {
  return {
    id: dto.id,
    pageNumber: dto.page_number,
    imageUrl: dto.original_image_url,
    rotation: normalizeRotation(dto.rotation),
    crop: toCrop(dto.crop),
  };
}

export function toPoemDetail(dto: PoemDetailDto): PoemDetail {
  return { id: dto.id, title: dto.title };
}
