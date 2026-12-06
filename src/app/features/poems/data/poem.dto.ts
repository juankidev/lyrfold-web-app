import { PoemStatus } from './poem.model';

/**
 * Item of `GET /api/v1/poems`.
 *
 * ASSUMPTION: the spec defines Poem as id, title, status, created_at, updated_at.
 * The library card also needs `page_count` and `cover_image_url`, so the list item
 * is assumed to include them. Confirm with the backend before relying on it.
 */
export interface PoemSummaryDto {
  readonly id: string;
  readonly title: string;
  readonly status: PoemStatus;
  readonly page_count: number;
  readonly cover_image_url: string | null;
  readonly updated_at: string;
}

/**
 * Body of `POST /api/v1/poems`.
 *
 * ASSUMPTION: the spec lists the endpoint but not its body. `title` is assumed to be optional
 * (the create screen allows leaving it empty). An empty title is stored as an empty string;
 * the UI shows the translated "Untitled" label instead of storing a translated text.
 */
export interface CreatePoemRequestDto {
  readonly title: string;
}

/** Response of `POST /api/v1/poems`: the spec's Poem. Only `id` is needed to continue the flow. */
export interface PoemDto {
  readonly id: string;
  readonly title: string;
  readonly status: PoemStatus;
  readonly created_at: string;
  readonly updated_at: string;
}

/** Item of `GET /api/v1/poems/{id}`. Only the fields the capture screen needs. */
export interface PoemDetailDto {
  readonly id: string;
  readonly title: string;
}

/**
 * Item of `GET /api/v1/poems/{id}/pages`. Fields as in the spec, plus one assumption:
 * `rotation` in degrees (0, 90, 180 or 270), which the spec leaves as "capture metadata".
 */
export interface ManuscriptPageDto {
  readonly id: string;
  readonly poem_id: string;
  readonly page_number: number;
  readonly original_image_url: string | null;
  readonly created_at: string;
  readonly rotation: number;
  readonly crop?: CropDto | null;
}

/**
 * ASSUMPTION: the crop is metadata on the page, as fractions (0 to 1) of the photo as it was
 * taken, before turning. The spec says originals are immutable and leaves editing to the client.
 */
export interface CropDto {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/**
 * Body of `PATCH /api/v1/pages/{id}`. The original photo is never touched.
 * ASSUMPTION: `rotation` turns the page, and `page_number` moves it to that position (the
 * backend shifts the other pages). The spec lists the endpoint but not its body.
 */
export interface ManuscriptPagePatchDto {
  readonly rotation?: number;
  readonly page_number?: number;
  /** `null` removes the crop. */
  readonly crop?: CropDto | null;
}
