import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';

import { API_CONFIG } from '../../../../core/api/api-config';
import { ExportDto, ExportRequestDto } from '../transcription.dto';
import { ExportRequest, PoemExport } from '../transcription.model';

function toExport(dto: ExportDto): PoemExport {
  return {
    id: dto.id,
    status: dto.status,
    downloadUrl: dto.download_url,
    filename: dto.filename,
    error: dto.error,
  };
}

/** Stateless data access for exports. The document is prepared in the background. */
@Injectable()
export class ExportClient {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_CONFIG).baseUrl;

  create(poemId: string, request: ExportRequest): Observable<PoemExport> {
    const body: ExportRequestDto = {
      format: request.format,
      include_original_pages: request.includeOriginalPages,
      language: request.language,
    };
    return this.http
      .post<ExportDto>(`${this.baseUrl}/poems/${poemId}/exports`, body)
      .pipe(map(toExport));
  }

  get(exportId: string): Observable<PoemExport> {
    return this.http.get<ExportDto>(`${this.baseUrl}/exports/${exportId}`).pipe(map(toExport));
  }
}
