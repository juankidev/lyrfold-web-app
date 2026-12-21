import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';

import { API_CONFIG } from '../../../../core/api/api-config';
import {
  toManuscriptPage,
  toReviewPoem,
  toTranscription,
  toTranscriptionPatchDto,
} from './review.mapper';
import {
  ManuscriptPageDto,
  PoemPatchDto,
  ReviewPoemDto,
  TranscriptionDto,
} from '../transcription.dto';
import {
  ManuscriptPage,
  ReviewPoem,
  Transcription,
  TranscriptionSave,
} from '../transcription.model';

/** Stateless data access for the review screen. Each client owns one endpoint family. */

@Injectable()
export class TranscriptionClient {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_CONFIG).baseUrl;

  /** Every version of the poem's transcription, newest first. */
  list(poemId: string): Observable<Transcription[]> {
    return this.http
      .get<TranscriptionDto[]>(`${this.baseUrl}/poems/${poemId}/transcriptions`)
      .pipe(
        map((versions) =>
          versions.map(toTranscription).sort((a, b) => b.versionNumber - a.versionNumber),
        ),
      );
  }

  /** The newest version of the poem's transcription, or null when it has none yet. */
  latest(poemId: string): Observable<Transcription | null> {
    return this.list(poemId).pipe(map((versions) => versions[0] ?? null));
  }

  /**
   * Starts a poem written from scratch: asks the API for its first (empty, manual) version.
   * Idempotent on the API side: it answers 201 with the new version, or 200 with the newest
   * existing one, so calling it again never creates a second version.
   */
  startManual(poemId: string): Observable<Transcription> {
    return this.http
      .post<TranscriptionDto>(`${this.baseUrl}/poems/${poemId}/transcriptions`, null)
      .pipe(map(toTranscription));
  }

  /** Marks the version as the poem's final text. */
  finalize(id: string): Observable<Transcription> {
    return this.http
      .post<TranscriptionDto>(`${this.baseUrl}/transcriptions/${id}/finalize`, {})
      .pipe(map(toTranscription));
  }

  save(id: string, save: TranscriptionSave): Observable<Transcription> {
    return this.http
      .patch<TranscriptionDto>(
        `${this.baseUrl}/transcriptions/${id}`,
        toTranscriptionPatchDto(save),
      )
      .pipe(map(toTranscription));
  }
}

@Injectable()
export class ManuscriptPagesClient {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_CONFIG).baseUrl;

  list(poemId: string): Observable<ManuscriptPage[]> {
    return this.http
      .get<ManuscriptPageDto[]>(`${this.baseUrl}/poems/${poemId}/pages`)
      .pipe(
        map((pages) => pages.map(toManuscriptPage).sort((a, b) => a.pageNumber - b.pageNumber)),
      );
  }
}

@Injectable()
export class ReviewPoemClient {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_CONFIG).baseUrl;

  get(poemId: string): Observable<ReviewPoem> {
    return this.http.get<ReviewPoemDto>(`${this.baseUrl}/poems/${poemId}`).pipe(map(toReviewPoem));
  }

  /** Changes the poem's title and/or status; answers with the poem as it is now. */
  update(poemId: string, patch: PoemPatchDto): Observable<ReviewPoem> {
    return this.http
      .patch<ReviewPoemDto>(`${this.baseUrl}/poems/${poemId}`, patch)
      .pipe(map(toReviewPoem));
  }
}
