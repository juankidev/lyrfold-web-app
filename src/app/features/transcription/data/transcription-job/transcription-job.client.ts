import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';

import { API_CONFIG } from '../../../../core/api/api-config';
import { TranscriptionJobDto } from '../transcription.dto';
import { TranscriptionJob } from '../transcription.model';

function toJob(dto: TranscriptionJobDto): TranscriptionJob {
  return {
    id: dto.id,
    pageId: dto.page_id,
    status: dto.status,
    error: dto.error,
    attempts: dto.attempts,
  };
}

/** Stateless data access for transcription jobs. The API returns quickly; the work happens in the background. */
@Injectable()
export class TranscriptionJobClient {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_CONFIG).baseUrl;

  start(pageId: string): Observable<TranscriptionJob> {
    return this.http
      .post<TranscriptionJobDto>(`${this.baseUrl}/pages/${pageId}/transcription-jobs`, {})
      .pipe(map(toJob));
  }

  get(jobId: string): Observable<TranscriptionJob> {
    return this.http
      .get<TranscriptionJobDto>(`${this.baseUrl}/transcription-jobs/${jobId}`)
      .pipe(map(toJob));
  }
}
