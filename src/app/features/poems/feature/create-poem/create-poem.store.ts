import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { PoemClient } from '../../data/poem/poem.client';

/** Feature state for the "create poem" page. Provided by the route. */
@Injectable()
export class CreatePoemStore {
  private readonly client = inject(PoemClient);
  private readonly destroyRef = inject(DestroyRef);

  readonly saving = signal(false);
  readonly failed = signal(false);

  /** Creates the poem and calls `onCreated` with its id. An empty title is valid. */
  create(title: string, onCreated: (id: string) => void): void {
    if (this.saving()) return;
    this.saving.set(true);
    this.failed.set(false);
    this.client
      .create(title.trim())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ id }) => {
          this.saving.set(false);
          onCreated(id);
        },
        error: () => {
          this.saving.set(false);
          this.failed.set(true);
        },
      });
  }
}
