/** Mirrors the poem statuses in the project spec (section 10). Labels live in the translation files. */
export type PoemStatus = 'draft' | 'in_review' | 'completed' | 'archived';

/** A poem as shown in the library list. */
export interface PoemSummary {
  readonly id: string;
  readonly title: string;
  readonly status: PoemStatus;
  readonly pageCount: number;
  /** First manuscript page, or null when the poem has no page yet. */
  readonly thumbnailUrl: string | null;
  readonly updatedAt: Date;
}

/** What the create flow needs from a newly created poem. */
export interface CreatedPoem {
  readonly id: string;
}

/** A poem as needed by screens that work on a single poem. */
export interface PoemDetail {
  readonly id: string;
  readonly title: string;
}

import { PageCrop } from '../../../shared/ui/page-image/page-crop';

export type PageRotation = 0 | 90 | 180 | 270;

/** One photographed page of a poem. */
export interface ManuscriptPage {
  readonly id: string;
  readonly pageNumber: number;
  /** The stored photo, or null when it is not available yet. */
  readonly imageUrl: string | null;
  /** Clockwise turn applied when showing the page. The original photo is never modified. */
  readonly rotation: PageRotation;
  /** The part of the photo to show, or null for all of it. The original photo is never modified. */
  readonly crop: PageCrop | null;
}
