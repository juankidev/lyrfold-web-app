import { PoemSummaryDto } from '../poem.dto';
import { PoemSummary } from '../poem.model';

/** API shapes never leak past `data/`: components only see `PoemSummary`. */
export function toPoemSummary(dto: PoemSummaryDto): PoemSummary {
  return {
    id: dto.id,
    title: dto.title,
    status: dto.status,
    pageCount: dto.page_count,
    thumbnailUrl: dto.cover_image_url,
    updatedAt: new Date(dto.updated_at),
  };
}
