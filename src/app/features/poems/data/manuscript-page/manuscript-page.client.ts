import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';

import { API_CONFIG } from '../../../../core/api/api-config';
import { toManuscriptPage } from './manuscript-page.mapper';
import { ManuscriptPageDto, ManuscriptPagePatchDto } from '../poem.dto';
import { PageCrop } from '../../../../shared/ui/page-image/page-crop';
import { ManuscriptPage, PageRotation } from '../poem.model';

/** Stateless data access for a poem's manuscript pages. */
@Injectable()
export class ManuscriptPageClient {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_CONFIG).baseUrl;

  list(poemId: string): Observable<ManuscriptPage[]> {
    return this.http
      .get<ManuscriptPageDto[]>(`${this.baseUrl}/poems/${poemId}/pages`)
      .pipe(
        map((pages) => pages.map(toManuscriptPage).sort((a, b) => a.pageNumber - b.pageNumber)),
      );
  }

  /**
   * Adds a page with a new original photo. With `replaces`, the new page takes the place of
   * that page, which is removed ("retake photo"): originals are never overwritten.
   * ASSUMPTION: the endpoint accepts a `replaces` form field and does both steps atomically.
   */
  add(poemId: string, image: File, replaces?: string): Observable<ManuscriptPage> {
    const form = new FormData();
    form.append('image', image);
    if (replaces) form.append('replaces', replaces);
    return this.http
      .post<ManuscriptPageDto>(`${this.baseUrl}/poems/${poemId}/pages`, form)
      .pipe(map(toManuscriptPage));
  }

  /** Moves the page to a position (1 is first); the other pages shift. */
  move(pageId: string, pageNumber: number): Observable<ManuscriptPage> {
    const body: ManuscriptPagePatchDto = { page_number: pageNumber };
    return this.http
      .patch<ManuscriptPageDto>(`${this.baseUrl}/pages/${pageId}`, body)
      .pipe(map(toManuscriptPage));
  }

  /** Deletes the page and its photo. The pages after it move up. */
  remove(pageId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/pages/${pageId}`);
  }

  /** Sets which part of the photo to show; `null` shows all of it. The photo is not changed. */
  setCrop(pageId: string, crop: PageCrop | null): Observable<ManuscriptPage> {
    const body: ManuscriptPagePatchDto = { crop };
    return this.http
      .patch<ManuscriptPageDto>(`${this.baseUrl}/pages/${pageId}`, body)
      .pipe(map(toManuscriptPage));
  }

  rotate(pageId: string, rotation: PageRotation): Observable<ManuscriptPage> {
    const body: ManuscriptPagePatchDto = { rotation };
    return this.http
      .patch<ManuscriptPageDto>(`${this.baseUrl}/pages/${pageId}`, body)
      .pipe(map(toManuscriptPage));
  }
}
