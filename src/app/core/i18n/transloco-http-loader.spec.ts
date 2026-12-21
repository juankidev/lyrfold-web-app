import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { TranslocoHttpLoader } from './transloco-http-loader';

describe('TranslocoHttpLoader', () => {
  let http: HttpTestingController;
  let loader: TranslocoHttpLoader;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    loader = TestBed.inject(TranslocoHttpLoader);
  });

  afterEach(() => http.verify());

  it('loads the global file of the language', () => {
    let result: unknown;
    loader.getTranslation('es').subscribe((translation) => (result = translation));

    const request = http.expectOne('/i18n/es.json');
    request.flush({ app: { name: 'Lyrfold' } });

    expect(result).toEqual({ app: { name: 'Lyrfold' } });
  });

  it('asks the browser to revalidate, so a release never shows keys from an old copy', () => {
    loader.getTranslation('en').subscribe();

    const request = http.expectOne('/i18n/en.json');

    expect(request.request.headers.get('Cache-Control')).toBe('no-cache');
    request.flush({});
  });
});
