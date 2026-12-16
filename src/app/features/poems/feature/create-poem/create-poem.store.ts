import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { PoemClient } from '../../data/poem/poem.client';

/** The two ways to start a poem: from a photo of the manuscript, or typed from scratch. */
export type CreatePath = 'photo' | 'write';

/** Feature state for the "create poem" page. Provided by the route. */
@Injectable()
export class CreatePoemStore {
  private readonly client = inject(PoemClient);
  private readonly destroyRef = inject(DestroyRef);

  readonly saving = signal(false);
  readonly failed = signal(false);
  /** Which way the poem being created will continue; null when nothing is being created. */
  readonly path = signal<CreatePath | null>(null);

  /**
   * Creates the poem and calls `onCreated` with its id. An empty title is valid.
   * `path` does not change what is created (both ways create the same poem); it only lets
   * the page say which button is working.
   */
  create(title: string, onCreated: (id: string) => void, path: CreatePath = 'photo'): void {
    if (this.saving()) return;
    this.saving.set(true);
    this.path.set(path);
    this.failed.set(false);
    this.client
      .create(title.trim())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ id }) => {
          this.saving.set(false);
          this.path.set(null);
          onCreated(id);
        },
        error: () => {
          this.saving.set(false);
          this.path.set(null);
          this.failed.set(true);
        },
      });
  }
}
