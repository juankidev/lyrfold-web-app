import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { Observable } from 'rxjs';

import { PoemClient } from '../../data/poem/poem.client';
import { PoemStatus, PoemSummary } from '../../data/poem.model';

export type StatusFilter = 'all' | PoemStatus;

/** What the user just did, for a polite announcement. */
export type LibraryNotice = 'archived' | 'restored' | 'deleted';
export type LibraryAction = 'archive' | 'restore' | 'delete';

/** Lowercase and strip accents so "busque" finds "busqué". */
function normalize(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/** Feature state for the library page. Provided by the route, so it lives and dies with it. */
@Injectable()
export class PoemsLibraryStore {
  private readonly client = inject(PoemClient);
  private readonly destroyRef = inject(DestroyRef);

  readonly poems = signal<readonly PoemSummary[]>([]);
  readonly loading = signal(false);
  readonly error = signal(false);
  /** True once a load has succeeded, so an empty list is known to be a real empty library. */
  private readonly loaded = signal(false);
  readonly status = signal<StatusFilter>('all');
  readonly query = signal('');
  /** The poem an action is running on: its buttons wait, so nothing is sent twice. */
  readonly busyId = signal<string | null>(null);
  readonly notice = signal<LibraryNotice | null>(null);
  readonly actionError = signal<LibraryAction | null>(null);

  readonly total = computed(() => this.poems().length);
  readonly inReviewCount = computed(
    () => this.poems().filter((p) => p.status === 'in_review').length,
  );
  readonly isFiltering = computed(() => this.status() !== 'all' || this.query().trim() !== '');

  /** The user has no poems at all (not a search or filter that matches nothing). */
  readonly isEmpty = computed(
    () =>
      this.loaded() &&
      !this.loading() &&
      !this.error() &&
      this.total() === 0 &&
      !this.isFiltering(),
  );

  readonly visible = computed(() => {
    const status = this.status();
    const query = normalize(this.query().trim());
    return this.poems().filter(
      (p) => (status === 'all' || p.status === status) && normalize(p.title).includes(query),
    );
  });

  load(): void {
    this.loading.set(true);
    this.error.set(false);
    this.client
      .list()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (poems) => {
          this.poems.set(poems);
          this.loaded.set(true);
          this.loading.set(false);
        },
        error: () => {
          this.error.set(true);
          this.loading.set(false);
        },
      });
  }

  /** Archived poems are kept, just out of the way. Nothing is deleted. */
  archive(id: string): void {
    this.run(
      id,
      'archive',
      () => this.client.setStatus(id, 'archived'),
      (status) => {
        this.poems.update((all) => all.map((p) => (p.id === id ? { ...p, status } : p)));
        this.notice.set('archived');
      },
    );
  }

  /** The server decides the status the poem goes back to; the library shows what it answers. */
  restore(id: string): void {
    this.run(
      id,
      'restore',
      () => this.client.setStatus(id, 'draft'),
      (status) => {
        this.poems.update((all) => all.map((p) => (p.id === id ? { ...p, status } : p)));
        this.notice.set('restored');
      },
    );
  }

  /** Deletes for good. Only archived poems offer it, and the card asks first. */
  remove(id: string): void {
    this.run(
      id,
      'delete',
      () => this.client.remove(id),
      () => {
        this.poems.update((all) => all.filter((p) => p.id !== id));
        this.notice.set('deleted');
      },
    );
  }

  private run<T>(
    id: string,
    action: LibraryAction,
    request: () => Observable<T>,
    done: (result: T) => void,
  ): void {
    if (this.busyId() !== null) return;
    this.busyId.set(id);
    this.notice.set(null);
    this.actionError.set(null);
    request()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          done(result);
          this.busyId.set(null);
        },
        error: () => {
          this.actionError.set(action);
          this.busyId.set(null);
        },
      });
  }

  setStatus(status: StatusFilter): void {
    this.status.set(status);
  }

  setQuery(query: string): void {
    this.query.set(query);
  }
}
