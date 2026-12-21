import { HttpErrorResponse } from '@angular/common/http';
import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { concatMap, forkJoin, from } from 'rxjs';

import { ManuscriptPageClient } from '../../data/manuscript-page/manuscript-page.client';
import { PageCrop } from '../../../../shared/ui/page-image/page-crop';
import { ImageProblem, checkImage } from '../../data/image-upload-rules/image-upload-rules';
import { PoemClient } from '../../data/poem/poem.client';
import { ManuscriptPage, PageRotation, PoemDetail } from '../../data/poem.model';

export type CaptureStatus = 'loading' | 'ready' | 'notFound' | 'failed';
/** Why the last photo was not added. Mapped to translated text by the page. */
export type CaptureError =
  ImageProblem | 'uploadFailed' | 'rotateFailed' | 'moveFailed' | 'deleteFailed' | 'cropFailed';

function renumbered(pages: readonly ManuscriptPage[]): ManuscriptPage[] {
  return pages.map((page, i) => ({ ...page, pageNumber: i + 1 }));
}

/** State of the manuscript capture screen. Provided by the route, so it lives and dies with it. */
@Injectable()
export class ManuscriptCaptureStore {
  private readonly poems = inject(PoemClient);
  private readonly pagesClient = inject(ManuscriptPageClient);
  private readonly destroyRef = inject(DestroyRef);

  private poemId = '';

  readonly status = signal<CaptureStatus>('loading');
  readonly poem = signal<PoemDetail | null>(null);
  readonly pages = signal<readonly ManuscriptPage[]>([]);
  readonly activeId = signal<string | null>(null);
  /** Photos still on their way to the server. */
  readonly uploading = signal(0);
  readonly error = signal<CaptureError | null>(null);

  readonly active = computed(() => this.pages().find((p) => p.id === this.activeId()) ?? null);
  readonly canMoveEarlier = computed(
    () => this.pages().findIndex((p) => p.id === this.activeId()) > 0,
  );
  readonly canMoveLater = computed(() => {
    const index = this.pages().findIndex((p) => p.id === this.activeId());
    return index !== -1 && index < this.pages().length - 1;
  });
  readonly canTranscribe = computed(() => this.pages().length > 0 && this.uploading() === 0);

  load(poemId: string): void {
    this.poemId = poemId;
    this.status.set('loading');
    forkJoin({ poem: this.poems.get(poemId), pages: this.pagesClient.list(poemId) })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ poem, pages }) => {
          this.poem.set(poem);
          this.pages.set(pages);
          this.activeId.set(pages[0]?.id ?? null);
          this.status.set('ready');
        },
        error: (err: unknown) =>
          this.status.set(
            err instanceof HttpErrorResponse && err.status === 404 ? 'notFound' : 'failed',
          ),
      });
  }

  select(id: string): void {
    this.activeId.set(id);
  }

  dismissError(): void {
    this.error.set(null);
  }

  /** Adds each valid photo as a new page, one after another, and shows the last one added. */
  addFiles(files: readonly File[]): void {
    this.error.set(null);
    const valid: File[] = [];
    for (const file of files) {
      const problem = checkImage(file);
      if (problem) this.error.update((current) => current ?? problem);
      else valid.push(file);
    }
    if (valid.length === 0) return;

    this.uploading.update((n) => n + valid.length);
    from(valid)
      .pipe(
        concatMap((file) => this.pagesClient.add(this.poemId, file)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (page) => {
          this.pages.update((pages) => [...pages, page]);
          this.activeId.set(page.id);
          this.uploading.update((n) => n - 1);
        },
        error: () => {
          // concatMap stops at the first failure: the photos after it were never sent.
          this.uploading.set(0);
          this.error.set('uploadFailed');
        },
      });
  }

  /** Replaces the active page with a new original photo, in the same position. */
  retake(file: File | undefined): void {
    const page = this.active();
    if (!file || !page) return;
    this.error.set(null);
    const problem = checkImage(file);
    if (problem) {
      this.error.set(problem);
      return;
    }
    this.uploading.update((n) => n + 1);
    this.pagesClient
      .add(this.poemId, file, page.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (created) => {
          // The new page takes the old one's place; the original photo is never overwritten.
          this.pages.update((pages) => pages.map((p) => (p.id === page.id ? created : p)));
          this.activeId.set(created.id);
          this.uploading.update((n) => n - 1);
        },
        error: () => {
          this.uploading.update((n) => n - 1);
          this.error.set('uploadFailed');
        },
      });
  }

  /** Turns the active page a quarter clockwise. Shown at once; undone if saving fails. */
  rotate(): void {
    const page = this.active();
    if (!page) return;
    this.error.set(null);
    const next = ((page.rotation + 90) % 360) as PageRotation;
    this.replace({ ...page, rotation: next });
    this.pagesClient
      .rotate(page.id, next)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        error: () => {
          this.replace(page);
          this.error.set('rotateFailed');
        },
      });
  }

  /** Crops the active page (null shows the whole photo). Shown at once; undone if saving fails. */
  crop(crop: PageCrop | null): void {
    const page = this.active();
    if (!page) return;
    this.error.set(null);
    this.pages.update((pages) => pages.map((p) => (p.id === page.id ? { ...p, crop } : p)));
    this.pagesClient
      .setCrop(page.id, crop)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        error: () => {
          this.pages.update((pages) =>
            pages.map((p) => (p.id === page.id ? { ...p, crop: page.crop } : p)),
          );
          this.error.set('cropFailed');
        },
      });
  }

  /** Moves the active page one place earlier (-1) or later (1). Shown at once; undone if saving fails. */
  move(offset: -1 | 1): void {
    const page = this.active();
    if (!page) return;
    const before = this.pages();
    const from = before.findIndex((p) => p.id === page.id);
    const to = from + offset;
    if (to < 0 || to >= before.length) return;
    this.error.set(null);
    const reordered = [...before];
    reordered.splice(to, 0, reordered.splice(from, 1)[0]);
    this.pages.set(renumbered(reordered));
    this.pagesClient
      .move(page.id, to + 1)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        error: () => {
          this.pages.set(before);
          this.error.set('moveFailed');
        },
      });
  }

  /** Deletes the active page. Shown at once; brought back if the server refuses. */
  remove(): void {
    const page = this.active();
    if (!page) return;
    this.error.set(null);
    const before = this.pages();
    const index = before.findIndex((p) => p.id === page.id);
    const remaining = renumbered(before.filter((p) => p.id !== page.id));
    this.pages.set(remaining);
    this.activeId.set(remaining[Math.min(index, remaining.length - 1)]?.id ?? null);
    this.pagesClient
      .remove(page.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        error: () => {
          this.pages.set(before);
          this.activeId.set(page.id);
          this.error.set('deleteFailed');
        },
      });
  }

  private replace(page: ManuscriptPage): void {
    this.pages.update((pages) => pages.map((p) => (p.id === page.id ? page : p)));
  }
}
