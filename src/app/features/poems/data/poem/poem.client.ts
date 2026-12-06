import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';

import { API_CONFIG } from '../../../../core/api/api-config';
import { toPoemDetail } from '../manuscript-page/manuscript-page.mapper';
import { CreatePoemRequestDto, PoemDetailDto, PoemDto, PoemSummaryDto } from '../poem.dto';
import { CreatedPoem, PoemDetail, PoemStatus, PoemSummary } from '../poem.model';
import { toPoemSummary } from './poem.mapper';

/** Stateless data access for poems. Components never call it directly; the feature store does. */
@Injectable()
export class PoemClient {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_CONFIG).baseUrl;

  list(): Observable<PoemSummary[]> {
    return this.http
      .get<PoemSummaryDto[]>(`${this.baseUrl}/poems`)
      .pipe(map((items) => items.map(toPoemSummary)));
  }

  get(id: string): Observable<PoemDetail> {
    return this.http.get<PoemDetailDto>(`${this.baseUrl}/poems/${id}`).pipe(map(toPoemDetail));
  }

  /**
   * Archives a poem, or takes it out of the archive. Leaving the archive does not restore the
   * status you ask for: the server picks the one the poem's content implies (draft, in review
   * or completed), so the answer is the status the poem really has now.
   */
  setStatus(id: string, status: PoemStatus): Observable<PoemStatus> {
    return this.http
      .patch<PoemDto>(`${this.baseUrl}/poems/${id}`, { status })
      .pipe(map((poem) => poem.status));
  }

  /** Deletes the poem for good: its text, its versions and its photos. */
  remove(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/poems/${id}`);
  }

  create(title: string): Observable<CreatedPoem> {
    const body: CreatePoemRequestDto = { title };
    return this.http
      .post<PoemDto>(`${this.baseUrl}/poems`, body)
      .pipe(map((poem) => ({ id: poem.id })));
  }
}
