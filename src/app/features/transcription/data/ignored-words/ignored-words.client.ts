import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { API_CONFIG } from '../../../../core/api/api-config';
import { IgnoredWordDto } from '../transcription.dto';
import { IgnoredWord } from '../transcription.model';

/** Stateless data access for the signed-in author's ignored words. */
@Injectable()
export class IgnoredWordsClient {
  private readonly http = inject(HttpClient);
  private readonly url = `${inject(API_CONFIG).baseUrl}/me/ignored-words`;

  list(): Observable<IgnoredWord[]> {
    // The DTO has the same shape as the model, so there is nothing to map.
    return this.http.get<IgnoredWordDto[]>(this.url);
  }

  /** Idempotent: ignoring a word again answers with the one already stored. */
  add(word: string): Observable<IgnoredWord> {
    // In the body, not the address: addresses end up in access logs.
    return this.http.post<IgnoredWordDto>(this.url, { word });
  }

  remove(id: string): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
