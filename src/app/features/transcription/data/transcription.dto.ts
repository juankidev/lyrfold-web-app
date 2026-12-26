import { SpellLanguage } from '../../../shared/spell-check/spell-checker';
import {
  ExportFormat,
  ExportStatus,
  PoemStatus,
  TranscriptionSource,
  TranscriptionStatus,
} from './transcription.model';

/**
 * Item of `GET /api/v1/poems/{id}/transcriptions`, and the body returned by
 * `PATCH /api/v1/transcriptions/{id}`.
 *
 * ASSUMPTION: the spec lists id, poem_id, version_number, content, status, source and
 * timestamps, plus unspecified "confidence data". The review screen needs the uncertain
 * words and their alternative readings, so they are assumed to be exposed as
 * `uncertain_spans` (character offsets into `content`). Confirm with the backend.
 *
 * ASSUMPTION (agreed with the backend): `format_spans` lists the italic, bold and underline
 * ranges over `content`. It is never null and is
 * empty for plain text. The mapper still tolerates a missing field. Offsets are Unicode code
 * points, not UTF-16 units: the mapper converts them.
 */
export interface TranscriptionDto {
  readonly id: string;
  readonly poem_id: string;
  readonly version_number: number;
  readonly status: TranscriptionStatus;
  readonly source: TranscriptionSource;
  readonly content: string;
  readonly uncertain_spans: readonly UncertainSpanDto[];
  readonly format_spans?: readonly FormatSpanDto[];
  readonly created_at: string;
  readonly updated_at: string;
}

export interface FormatSpanDto {
  readonly start: number;
  readonly end: number;
  readonly type: 'italic' | 'bold' | 'underline';
}

export interface UncertainSpanDto {
  readonly start: number;
  readonly end: number;
  readonly alternatives: readonly string[];
}

/** Item of `GET /api/v1/poems/{id}/pages` (fields as in the spec). */
export interface ManuscriptPageDto {
  readonly id: string;
  readonly poem_id: string;
  readonly page_number: number;
  readonly original_image_url: string | null;
  readonly created_at: string;
  /** Capture metadata (see the poems feature's DTO for the assumptions). */
  readonly rotation?: number;
  readonly crop?: {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
  } | null;
}

/**
 * Body of `PATCH /api/v1/poems/{id}` (the spec lists the endpoint; editing the title and
 * setting the status are in its MVP scope). Only what changed is sent.
 */
export interface PoemPatchDto {
  readonly title?: string;
  readonly status?: PoemStatus;
  /** The API ignores null: a chosen language can be changed, not cleared. */
  readonly language?: SpellLanguage;
}

/** Subset of `GET /api/v1/poems/{id}` used by the review header. */
export interface ReviewPoemDto {
  readonly id: string;
  readonly title: string;
  readonly status: PoemStatus;
  readonly language?: SpellLanguage | null;
}

/**
 * Body of `PATCH /api/v1/transcriptions/{id}`.
 * ASSUMPTION: marking a transcription as reviewed is `status: 'reviewed'` on this endpoint;
 * the spec only names `POST .../finalize` for the final state.
 *
 * `format_spans` is optional like `content`. The poem editor sends both on every save; the
 * review screen sends only `content`, which leaves the stored formatting as it is. An empty
 * list clears it. The API counts offsets in Unicode code points (Python string indices) and
 * `\r\n` as two characters; the client converts from and to the editor's UTF-16 offsets.
 * Backend limits: at most 5000 spans per request, and 422 `VALIDATION_ERROR` for a span out of range.
 */
export interface TranscriptionPatchDto {
  readonly content?: string;
  readonly format_spans?: readonly FormatSpanDto[];
  readonly status?: 'reviewed';
}

/**
 * `POST /api/v1/pages/{page_id}/transcription-jobs` and `GET /api/v1/transcription-jobs/{job_id}`.
 *
 * ASSUMPTIONS (the spec names the endpoints and a job's status, provider, error and timestamps,
 * but not the status values or whether starting is repeatable):
 * - `status` is one of queued, processing, completed, failed.
 * - Starting a job for a page that already has one queued or processing returns that job
 *   instead of creating another, so reloading the processing screen cannot duplicate work.
 * - A job reports no percentage; progress is derived from how many jobs have finished.
 */
export interface TranscriptionJobDto {
  readonly id: string;
  readonly page_id: string;
  readonly status: 'queued' | 'processing' | 'completed' | 'failed';
  readonly attempts: number;
  readonly error: string | null;
}

/**
 * Body of `POST /api/v1/poems/{id}/exports`.
 *
 * ASSUMPTIONS (the spec names the endpoints, the formats and that the document language is
 * chosen at export time, but not the fields):
 * - The body is `{ format, include_original_pages, language }`.
 * - The export is prepared in the background: the response has `status: "pending"` and the
 *   screen polls `GET /api/v1/exports/{id}` until it is `ready` or `failed`.
 * - A ready export has a `download_url` (and a `filename` to save it as).
 */
export interface ExportRequestDto {
  readonly format: ExportFormat;
  readonly include_original_pages: boolean;
  readonly language: string;
}

export interface ExportDto {
  readonly id: string;
  readonly poem_id: string;
  readonly format: ExportFormat;
  readonly status: ExportStatus;
  readonly download_url: string | null;
  readonly filename: string | null;
  readonly error: string | null;
}

/** An item of `GET /api/v1/me/ignored-words`, and the answer to adding one. */
export interface IgnoredWordDto {
  readonly id: string;
  readonly word: string;
}
