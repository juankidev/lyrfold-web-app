import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Observable, of, Subject, throwError } from 'rxjs';
import { describe, expect, it } from 'vitest';

import { API_CONFIG } from '../../../../core/api/api-config';
import { ManuscriptPageClient } from '../../data/manuscript-page/manuscript-page.client';
import { PoemClient } from '../../data/poem/poem.client';
import { ManuscriptPage, PageRotation, PoemDetail } from '../../data/poem.model';
import { PageCrop } from '../../../../shared/ui/page-image/page-crop';
import { ManuscriptCaptureStore } from './manuscript-capture.store';

const page = (id: string, n: number, rotation: PageRotation = 0): ManuscriptPage => ({
  id,
  pageNumber: n,
  imageUrl: null,
  rotation,
  crop: null,
});

class FakePoems extends PoemClient {
  result: Observable<PoemDetail> = of({ id: 'p1', title: 'Marea' });
  override get(): Observable<PoemDetail> {
    return this.result;
  }
}

class FakePages extends ManuscriptPageClient {
  existing: ManuscriptPage[] = [page('a', 1)];
  added: string[] = [];
  replaces: (string | undefined)[] = [];
  addResult: (file: File) => Observable<ManuscriptPage> = (file) =>
    of(
      file.name === 'again.jpg'
        ? { ...page('b', 1), imageUrl: '/again.jpg' }
        : page(`new-${file.name}`, 2),
    );
  rotateResult: Observable<ManuscriptPage> = of(page('a', 1, 90));
  rotated: PageRotation[] = [];
  cropped: (PageCrop | null)[] = [];
  cropResult: Observable<ManuscriptPage> = of(page('a', 1));
  moved: [string, number][] = [];
  removed: string[] = [];
  moveResult: Observable<ManuscriptPage> = of(page('a', 1));
  removeResult: Observable<void> = of(undefined);

  override list(): Observable<ManuscriptPage[]> {
    return of(this.existing);
  }
  override add(_poemId: string, image: File, replaces?: string): Observable<ManuscriptPage> {
    this.added.push(image.name);
    this.replaces.push(replaces);
    return this.addResult(image);
  }
  override setCrop(_id: string, crop: PageCrop | null): Observable<ManuscriptPage> {
    this.cropped.push(crop);
    return this.cropResult;
  }
  override move(id: string, pageNumber: number): Observable<ManuscriptPage> {
    this.moved.push([id, pageNumber]);
    return this.moveResult;
  }
  override remove(id: string): Observable<void> {
    this.removed.push(id);
    return this.removeResult;
  }
  override rotate(_id: string, rotation: PageRotation): Observable<ManuscriptPage> {
    this.rotated.push(rotation);
    return this.rotateResult;
  }
}

const photo = (name: string, type = 'image/jpeg', size = 1000) =>
  new File([new Uint8Array(size)], name, { type });

function setup() {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      { provide: API_CONFIG, useValue: { baseUrl: '/api/v1', useMock: false } },
      { provide: PoemClient, useClass: FakePoems },
      { provide: ManuscriptPageClient, useClass: FakePages },
      ManuscriptCaptureStore,
    ],
  });
  const store = TestBed.inject(ManuscriptCaptureStore);
  return {
    store,
    poems: TestBed.inject(PoemClient) as FakePoems,
    pages: TestBed.inject(ManuscriptPageClient) as FakePages,
  };
}

describe('ManuscriptCaptureStore', () => {
  describe('load', () => {
    it('shows the poem and its pages, with the first page active', () => {
      const { store } = setup();

      store.load('p1');

      expect(store.status()).toBe('ready');
      expect(store.poem()?.title).toBe('Marea');
      expect(store.pages()).toHaveLength(1);
      expect(store.activeId()).toBe('a');
    });

    it('starts empty for a poem without pages', () => {
      const { store, pages } = setup();
      pages.existing = [];

      store.load('p1');

      expect(store.status()).toBe('ready');
      expect(store.active()).toBeNull();
      expect(store.canTranscribe()).toBe(false);
    });

    it('tells a missing poem apart from a failure', () => {
      const { store, poems } = setup();
      poems.result = throwError(() => new HttpErrorResponse({ status: 404 }));
      store.load('nope');
      expect(store.status()).toBe('notFound');

      poems.result = throwError(() => new HttpErrorResponse({ status: 500 }));
      store.load('p1');
      expect(store.status()).toBe('failed');
    });
  });

  describe('addFiles', () => {
    it('adds each photo as a page, in order, and shows the last one', () => {
      const { store, pages } = setup();
      store.load('p1');

      store.addFiles([photo('one.jpg'), photo('two.jpg')]);

      expect(pages.added).toEqual(['one.jpg', 'two.jpg']);
      expect(store.pages().map((p) => p.id)).toEqual(['a', 'new-one.jpg', 'new-two.jpg']);
      expect(store.activeId()).toBe('new-two.jpg');
      expect(store.uploading()).toBe(0);
      expect(store.error()).toBeNull();
    });

    it('does not send files that are not accepted images, and says why', () => {
      const { store, pages } = setup();
      store.load('p1');

      store.addFiles([photo('notes.pdf', 'application/pdf')]);
      expect(store.error()).toBe('unsupportedType');

      store.addFiles([photo('huge.jpg', 'image/jpeg', 10 * 1024 * 1024 + 1)]);
      expect(store.error()).toBe('tooLarge');

      expect(pages.added).toEqual([]);
    });

    it('still adds the valid photos of a mixed selection and reports the rejected one', () => {
      const { store, pages } = setup();
      store.load('p1');

      store.addFiles([photo('ok.jpg'), photo('notes.pdf', 'application/pdf')]);

      expect(pages.added).toEqual(['ok.jpg']);
      expect(store.error()).toBe('unsupportedType');
    });

    it('is busy while a photo is on its way, so the user cannot transcribe a partial set', () => {
      const { store, pages } = setup();
      store.load('p1');
      const pending = new Subject<ManuscriptPage>();
      pages.addResult = () => pending;

      store.addFiles([photo('one.jpg')]);

      expect(store.uploading()).toBe(1);
      expect(store.canTranscribe()).toBe(false);

      pending.next(page('new', 2));
      pending.complete();

      expect(store.uploading()).toBe(0);
      expect(store.canTranscribe()).toBe(true);
    });

    it('stops at the first failure and keeps what was already added', () => {
      const { store, pages } = setup();
      store.load('p1');
      pages.addResult = (file) =>
        file.name === 'bad.jpg'
          ? throwError(() => new Error('boom'))
          : of(page(`new-${file.name}`, 2));

      store.addFiles([photo('good.jpg'), photo('bad.jpg'), photo('never.jpg')]);

      expect(store.error()).toBe('uploadFailed');
      expect(store.uploading()).toBe(0);
      expect(store.pages().map((p) => p.id)).toEqual(['a', 'new-good.jpg']);
      expect(pages.added).toEqual(['good.jpg', 'bad.jpg']);
    });
  });

  describe('retake', () => {
    it('puts a new page in the place of the active one, asking the server to replace it', () => {
      const { store, pages } = setup();
      store.load('p1');

      store.retake(photo('again.jpg'));

      expect(pages.replaces).toEqual(['a']);
      expect(store.pages().map((p) => p.id)).toEqual(['b']);
      expect(store.pages()[0].imageUrl).toBe('/again.jpg');
      expect(store.activeId()).toBe('b');
    });

    it('rejects an unsupported photo without calling the server', () => {
      const { store, pages } = setup();
      store.load('p1');

      store.retake(photo('notes.pdf', 'application/pdf'));

      expect(store.error()).toBe('unsupportedType');
      expect(pages.added).toEqual([]);
    });

    it('keeps the old page and reports a failed upload', () => {
      const { store, pages } = setup();
      store.load('p1');
      pages.addResult = () => throwError(() => new Error('boom'));

      store.retake(photo('again.jpg'));

      expect(store.error()).toBe('uploadFailed');
      expect(store.uploading()).toBe(0);
      expect(store.pages().map((p) => p.id)).toEqual(['a']);
    });
  });

  describe('rotate', () => {
    it('turns the active page a quarter clockwise, wrapping after a full turn', () => {
      const { store, pages } = setup();
      pages.existing = [page('a', 1, 270)];
      store.load('p1');

      store.rotate();

      expect(store.active()?.rotation).toBe(0);
      expect(pages.rotated).toEqual([0]);
    });

    it('shows the turn at once and undoes it if saving fails', () => {
      const { store, pages } = setup();
      store.load('p1');
      const pending = new Subject<ManuscriptPage>();
      pages.rotateResult = pending;

      store.rotate();
      expect(store.active()?.rotation).toBe(90);

      pending.error(new Error('boom'));

      expect(store.active()?.rotation).toBe(0);
      expect(store.error()).toBe('rotateFailed');
    });
  });

  describe('reordering and deleting pages', () => {
    function three() {
      const ctx = setup();
      ctx.pages.existing = [page('a', 1), page('b', 2), page('c', 3)];
      ctx.store.load('p1');
      return ctx;
    }

    it('moves the active page later and renumbers, telling the server its new position', () => {
      const { store, pages } = three();
      store.select('a');

      store.move(1);

      expect(store.pages().map((p) => [p.id, p.pageNumber])).toEqual([
        ['b', 1],
        ['a', 2],
        ['c', 3],
      ]);
      expect(pages.moved).toEqual([['a', 2]]);
      expect(store.activeId()).toBe('a');
    });

    it('does not move the first page earlier or the last page later', () => {
      const { store, pages } = three();

      expect(store.canMoveEarlier()).toBe(false);
      expect(store.canMoveLater()).toBe(true);
      store.move(-1);
      store.select('c');
      expect(store.canMoveLater()).toBe(false);
      store.move(1);

      expect(pages.moved).toEqual([]);
    });

    it('puts the order back when the server refuses the move', () => {
      const { store, pages } = three();
      pages.moveResult = throwError(() => new HttpErrorResponse({ status: 500 }));
      store.select('b');

      store.move(-1);

      expect(store.pages().map((p) => p.id)).toEqual(['a', 'b', 'c']);
      expect(store.error()).toBe('moveFailed');
    });

    it('deletes the active page, renumbers, and shows the page that took its place', () => {
      const { store, pages } = three();
      store.select('b');

      store.remove();

      expect(pages.removed).toEqual(['b']);
      expect(store.pages().map((p) => [p.id, p.pageNumber])).toEqual([
        ['a', 1],
        ['c', 2],
      ]);
      expect(store.activeId()).toBe('c');
    });

    it('shows the previous page when the last one is deleted, and nothing when none is left', () => {
      const { store } = three();
      store.select('c');
      store.remove();
      expect(store.activeId()).toBe('b');

      store.remove();
      store.remove();

      expect(store.pages()).toEqual([]);
      expect(store.activeId()).toBeNull();
      expect(store.canTranscribe()).toBe(false);
    });

    it('brings the page back when the server refuses the deletion', () => {
      const { store, pages } = three();
      pages.removeResult = throwError(() => new HttpErrorResponse({ status: 500 }));
      store.select('b');

      store.remove();

      expect(store.pages().map((p) => p.id)).toEqual(['a', 'b', 'c']);
      expect(store.activeId()).toBe('b');
      expect(store.error()).toBe('deleteFailed');
    });
  });

  describe('cropping', () => {
    const CROP: PageCrop = { x: 0.1, y: 0.1, width: 0.5, height: 0.5 };

    it('shows the crop at once and tells the server', () => {
      const { store, pages } = setup();
      store.load('p1');

      store.crop(CROP);

      expect(store.active()?.crop).toEqual(CROP);
      expect(pages.cropped).toEqual([CROP]);
    });

    it('takes the crop off with null', () => {
      const { store, pages } = setup();
      store.load('p1');
      store.crop(CROP);

      store.crop(null);

      expect(store.active()?.crop).toBeNull();
      expect(pages.cropped).toEqual([CROP, null]);
    });

    it('puts the old crop back when the server refuses', () => {
      const { store, pages } = setup();
      pages.cropResult = throwError(() => new HttpErrorResponse({ status: 500 }));
      store.load('p1');

      store.crop(CROP);

      expect(store.active()?.crop).toBeNull();
      expect(store.error()).toBe('cropFailed');
    });
  });
});
