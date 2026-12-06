import { inject } from '@angular/core';
import { delay, map, Observable, of } from 'rxjs';

import { MockPageRecord, MockDb } from '../../../../core/mock/mock-db';
import { normalizeRotation, toCrop } from './manuscript-page.mapper';
import { ManuscriptPageClient } from './manuscript-page.client';
import { PageCrop } from '../../../../shared/ui/page-image/page-crop';
import { ManuscriptPage, PageRotation } from '../poem.model';

function toPage(record: MockPageRecord): ManuscriptPage {
  return {
    id: record.id,
    pageNumber: record.pageNumber,
    imageUrl: record.imageUrl,
    rotation: normalizeRotation(record.rotation),
    crop: toCrop(record.crop),
  };
}

/**
 * Development stand-in for `ManuscriptPageClient` until the backend exists.
 * Photos stay in the browser (object URLs): nothing is uploaded anywhere.
 */
export class InMemoryManuscriptPageClient extends ManuscriptPageClient {
  private readonly db = inject(MockDb);

  override list(poemId: string): Observable<ManuscriptPage[]> {
    return of(this.db.list(poemId).map(toPage)).pipe(delay(250));
  }

  override add(poemId: string, image: File, replaces?: string): Observable<ManuscriptPage> {
    const record = this.db.add(poemId, URL.createObjectURL(image), replaces);
    return of(record).pipe(delay(400), map(toPage));
  }

  override move(pageId: string, pageNumber: number): Observable<ManuscriptPage> {
    return of(this.db.move(pageId, pageNumber)).pipe(delay(150), map(toPage));
  }

  override remove(pageId: string): Observable<void> {
    this.db.remove(pageId);
    return of(undefined).pipe(delay(150));
  }

  override setCrop(pageId: string, crop: PageCrop | null): Observable<ManuscriptPage> {
    return of(this.db.update(pageId, { crop })).pipe(delay(150), map(toPage));
  }

  override rotate(pageId: string, rotation: PageRotation): Observable<ManuscriptPage> {
    return of(this.db.update(pageId, { rotation })).pipe(delay(150), map(toPage));
  }
}
