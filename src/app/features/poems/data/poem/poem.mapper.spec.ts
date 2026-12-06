import { describe, expect, it } from 'vitest';

import { PoemSummaryDto } from '../poem.dto';
import { toPoemSummary } from './poem.mapper';

describe('toPoemSummary', () => {
  const dto: PoemSummaryDto = {
    id: 'p1',
    title: 'Lluvia de noviembre',
    status: 'completed',
    page_count: 1,
    cover_image_url: 'https://cdn.example/p1.jpg',
    updated_at: '2026-11-28T10:30:00Z',
  };

  it('maps snake_case API fields to the frontend model', () => {
    expect(toPoemSummary(dto)).toEqual({
      id: 'p1',
      title: 'Lluvia de noviembre',
      status: 'completed',
      pageCount: 1,
      thumbnailUrl: 'https://cdn.example/p1.jpg',
      updatedAt: new Date('2026-11-28T10:30:00Z'),
    });
  });

  it('keeps a missing cover as null', () => {
    expect(toPoemSummary({ ...dto, cover_image_url: null }).thumbnailUrl).toBeNull();
  });
});
