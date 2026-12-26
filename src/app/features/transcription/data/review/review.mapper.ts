import { clampCrop, isFullCrop, PageCrop } from '../../../../shared/ui/page-image/page-crop';
import { fromCodePointSpans, toCodePointSpans } from '../../../../shared/utils/rich-text';
import { ManuscriptPageDto, ReviewPoemDto, TranscriptionDto } from '../transcription.dto';
import {
  ManuscriptPage,
  ReviewPoem,
  Transcription,
  TranscriptionSave,
} from '../transcription.model';
import { TranscriptionPatchDto } from '../transcription.dto';

/** The body of a save: editor offsets (UTF-16) become the API's code point offsets. */
export function toTranscriptionPatchDto(save: TranscriptionSave): TranscriptionPatchDto {
  return {
    ...(save.content !== undefined ? { content: save.content } : {}),
    ...(save.status ? { status: save.status } : {}),
    ...(save.formatSpans ? { format_spans: toCodePointSpans(save.content, save.formatSpans) } : {}),
  };
}

export function toTranscription(dto: TranscriptionDto): Transcription {
  // Code point offsets and `\r\n` from the API become the editor's UTF-16 offsets and `\n`.
  const text = fromCodePointSpans(dto.content, dto.format_spans ?? []);
  return {
    id: dto.id,
    poemId: dto.poem_id,
    versionNumber: dto.version_number,
    status: dto.status,
    source: dto.source,
    content: text.content,
    uncertainSpans: dto.uncertain_spans.map(({ start, end, alternatives }) => ({
      start,
      end,
      alternatives,
    })),
    formatSpans: text.spans,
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
    rotation: Number.isFinite(dto.rotation)
      ? (((Math.round(dto.rotation! / 90) % 4) + 4) % 4) * 90
      : 0,
    crop: toCrop(dto.crop),
  };
}

export function toReviewPoem(dto: ReviewPoemDto): ReviewPoem {
  return { id: dto.id, title: dto.title, status: dto.status, language: dto.language ?? null };
}
