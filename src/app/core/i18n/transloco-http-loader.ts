import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Translation, TranslocoLoader } from '@jsverse/transloco';
import { Observable } from 'rxjs';

/** Loads the global (shared) translation file for a language from `public/i18n`. */
@Injectable({ providedIn: 'root' })
export class TranslocoHttpLoader implements TranslocoLoader {
  private readonly http = inject(HttpClient);

  getTranslation(lang: string): Observable<Translation> {
    // The files have no hash in their name: without `no-cache` the browser may keep serving an old
    // copy after a release, and new keys show up as raw text.
    return this.http.get<Translation>(`/i18n/${lang}.json`, {
      headers: { 'Cache-Control': 'no-cache' },
    });
  }
}
