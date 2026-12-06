import { clampCrop, isFullCrop, PageCrop } from '../../../../shared/ui/page-image/page-crop';
import { ManuscriptPageDto, ReviewPoemDto, TranscriptionDto } from '../transcription.dto';
import { ManuscriptPage, ReviewPoem, Transcription } from '../transcription.model';

export function toTranscription(dto: TranscriptionDto): Transcription {
  return {
    id: dto.id,
    poemId: dto.poem_id,
    versionNumber: dto.version_number,
    status: dto.status,
    source: dto.source,
    content: dto.content,
    uncertainSpans: dto.uncertain_spans.map(({ start, end, alternatives }) => ({
      start,
      end,
      alternatives,
    })),
    createdAt: dto.created_at,
  };
}

function toCrop(dto: ManuscriptPageDto['crop']): PageCrop | null {
  if (!dto || ![dto.x, dto.y, dto.width, dto.height].every(Number.isFinite)) return null;
  const crop = clampCrop(dto);
  return isFullCrop(crop) ? null : crop;
}

export function toManuscriptPage(dto: ManuscriptPageDto): ManuscriptPage {
  return {
    id: dto.id,
    pageNumber: dto.page_number,
    imageUrl: dto.original_image_url,
    rotation: Number.isFinite(dto.rotation) ? (((Math.round(dto.rotation! / 90) % 4) + 4) % 4) * 90 : 0,
    crop: toCrop(dto.crop),
  };
}

export function toReviewPoem(dto: ReviewPoemDto): ReviewPoem {
  return { id: dto.id, title: dto.title, status: dto.status };
}
