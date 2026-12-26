import { SpellLanguage } from '../../../shared/spell-check/spell-checker';
import { PageCrop } from '../../../shared/ui/page-image/page-crop';
import { FormatSpan } from '../../../shared/utils/rich-text';

/** Language-neutral codes, as in the spec (section 10). Labels live in the translation files. */
export type TranscriptionStatus = 'draft' | 'reviewed' | 'final';
export type TranscriptionSource = 'ai' | 'manual' | 'mixed';
export type PoemStatus = 'draft' | 'in_review' | 'completed' | 'archived';

/** A word or sequence the transcription is not sure about, as offsets into `content`. */
export interface UncertainSpan {
  readonly start: number;
  readonly end: number;
  /** Other readings the user can pick, never including the written one. */
  readonly alternatives: readonly string[];
}

export interface Transcription {
  readonly id: string;
  readonly poemId: string;
  readonly versionNumber: number;
  readonly status: TranscriptionStatus;
  readonly source: TranscriptionSource;
  /** Full text. Line breaks are `\n`; a blank line separates stanzas. */
  readonly content: string;
  readonly uncertainSpans: readonly UncertainSpan[];
  /** Italic, bold and underline over `content`, as UTF-16 offsets. Never null; empty when plain. */
  readonly formatSpans: readonly FormatSpan[];
  /** ISO timestamp of when this version was created. */
  readonly createdAt: string;
}

/**
 * What a save sends. Formatting always travels with the text it refers to, because the client
 * needs the text to convert the offsets. Leaving `formatSpans` out keeps the stored formatting;
 * an empty list clears it.
 */
export type TranscriptionSave =
  | { readonly content?: string; readonly status?: 'reviewed'; readonly formatSpans?: undefined }
  | {
      readonly content: string;
      readonly status?: 'reviewed';
      readonly formatSpans: readonly FormatSpan[];
    };

export interface ManuscriptPage {
  readonly id: string;
  readonly pageNumber: number;
  /** Original photo. Null in demo data, where a ruled placeholder is drawn instead. */
  readonly imageUrl: string | null;
  /** Clockwise turn in degrees (0, 90, 180 or 270) the user gave the page when capturing it. */
  readonly rotation: number;
  /** The part of the photo the user kept, or null for all of it. The photo itself is unchanged. */
  readonly crop: PageCrop | null;
}

/** What the review screen needs to know about the poem. Owned by this domain on purpose. */
export interface ReviewPoem {
  readonly id: string;
  readonly title: string;
  readonly status: PoemStatus;
  /** The spelling language the author chose; null while it is detected. */
  readonly language: SpellLanguage | null;
}

/** A piece of a line: plain text, or an uncertain word that can be selected. */
export interface TextToken {
  readonly text: string;
  /** Index into the spans array, or null for plain text. */
  readonly spanIndex: number | null;
}

export type Line = readonly TextToken[];
export type Stanza = readonly Line[];

/** Lifecycle of a transcription job. Language-neutral codes; labels live in translations. */
export type JobStatus = 'queued' | 'processing' | 'completed' | 'failed';

/** One page being read by the transcription provider. */
export interface TranscriptionJob {
  readonly id: string;
  readonly pageId: string;
  readonly status: JobStatus;
  /** Times the reading was tried. More than one while it is unfinished means it is being retried. */
  readonly attempts: number;
  /** Stable code when the job failed (e.g. `NO_TEXT_FOUND`), else null. Translated by the screen. */
  readonly error: string | null;
}

export type ExportFormat = 'docx' | 'pdf';
export type ExportStatus = 'pending' | 'ready' | 'failed';

/** What the user chose on the export screen. */
export interface ExportRequest {
  readonly format: ExportFormat;
  readonly includeOriginalPages: boolean;
  /** Language of the fixed labels inside the document (not of the poem). */
  readonly language: string;
}

/** A document being prepared, or ready to download. */
export interface PoemExport {
  readonly id: string;
  readonly status: ExportStatus;
  readonly downloadUrl: string | null;
  readonly filename: string | null;
  /** Stable code when preparing it failed (e.g. `EXPORT_FAILED`), else null. */
  readonly error: string | null;
}

/** A word the author does not want the spelling check to mark. */
export interface IgnoredWord {
  readonly id: string;
  /** As the server keeps it: normalized (NFC, lower case, straight apostrophe). */
  readonly word: string;
}
