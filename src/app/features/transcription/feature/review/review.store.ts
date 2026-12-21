import { HttpErrorResponse } from '@angular/common/http';
import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin } from 'rxjs';

import {
  ManuscriptPagesClient,
  ReviewPoemClient,
  TranscriptionClient,
} from '../../data/review/review.clients';
import {
  ManuscriptPage,
  ReviewPoem,
  Transcription,
  UncertainSpan,
} from '../../data/transcription.model';
import {
  applyReading,
  buildStanzas,
  keepAsWritten,
} from '../../data/transcription-text/transcription-text';

export type ReviewStatus = 'loading' | 'ready' | 'empty' | 'typed' | 'notFound' | 'failed';
export type SaveState = 'idle' | 'saving' | 'saved' | 'error';

/** State of the review screen. Provided by the route, so it lives and dies with it. */
@Injectable()
export class ReviewStore {
  private readonly poems = inject(ReviewPoemClient);
  private readonly pagesClient = inject(ManuscriptPagesClient);
  private readonly transcriptions = inject(TranscriptionClient);
  private readonly destroyRef = inject(DestroyRef);

  private poemId = '';

  readonly status = signal<ReviewStatus>('loading');
  readonly poem = signal<ReviewPoem | null>(null);
  readonly pages = signal<readonly ManuscriptPage[]>([]);
  readonly activePageId = signal<string | null>(null);

  private readonly transcription = signal<Transcription | null>(null);
  /** The text the user is editing, and the words still waiting for a decision. */
  readonly content = signal('');
  readonly spans = signal<readonly UncertainSpan[]>([]);
  readonly selected = signal<number | null>(null);

  private readonly savedContent = signal('');
  readonly saveState = signal<SaveState>('idle');

  readonly stanzas = computed(() => buildStanzas(this.content(), this.spans()));
  readonly pendingCount = computed(() => this.spans().length);
  readonly dirty = computed(() => this.content() !== this.savedContent());
  readonly isReviewed = computed(() => {
    const status = this.transcription()?.status;
    return status === 'reviewed' || status === 'final';
  });

  readonly activePage = computed(
    () => this.pages().find((page) => page.id === this.activePageId()) ?? null,
  );
  readonly selectedSpan = computed(() => {
    const index = this.selected();
    return index === null ? null : (this.spans()[index] ?? null);
  });
  readonly selectedWord = computed(() => {
    const span = this.selectedSpan();
    return span ? this.content().slice(span.start, span.end) : null;
  });

  load(poemId: string): void {
    this.poemId = poemId;
    this.status.set('loading');
    forkJoin({
      poem: this.poems.get(poemId),
      pages: this.pagesClient.list(poemId),
      transcription: this.transcriptions.latest(poemId),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ poem, pages, transcription }) => {
          this.poem.set(poem);
          this.pages.set(pages);
          this.activePageId.set(pages[0]?.id ?? null);
          this.setTranscription(transcription);
        },
        error: (error: unknown) =>
          this.status.set(
            error instanceof HttpErrorResponse && error.status === 404 ? 'notFound' : 'failed',
          ),
      });
  }

  retry(): void {
    this.load(this.poemId);
  }

  select(index: number): void {
    this.selected.set(index);
  }

  selectPage(id: string): void {
    this.activePageId.set(id);
  }

  /** Replace the selected uncertain word with one of its alternative readings. */
  accept(reading: string): void {
    const index = this.selected();
    if (index === null) return;
    const result = applyReading(this.content(), this.spans(), index, reading);
    this.content.set(result.content);
    this.spans.set(result.spans);
    this.selectNextAfterResolving(index);
  }

  /** Confirm the selected word as written. */
  keep(): void {
    const index = this.selected();
    if (index === null) return;
    this.spans.set(keepAsWritten(this.spans(), index));
    this.selectNextAfterResolving(index);
  }

  save(): void {
    this.persist({ content: this.content() });
  }

  markReviewed(): void {
    this.persist({ content: this.content(), status: 'reviewed' });
  }

  private persist(patch: { content: string; status?: 'reviewed' }): void {
    const current = this.transcription();
    if (!current || this.saveState() === 'saving') return;

    this.saveState.set('saving');
    this.transcriptions
      .save(current.id, patch)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (saved) => {
          this.transcription.set(saved);
          this.savedContent.set(patch.content);
          this.saveState.set('saved');
        },
        error: () => this.saveState.set('error'), // edits stay in memory so nothing is lost
      });
  }

  private setTranscription(transcription: Transcription | null): void {
    this.transcription.set(transcription);
    // A poem written from scratch has no manuscript to compare with and no readings to
    // decide on: its place is the editor, which the page opens when it sees this status.
    if (this.pages().length === 0 || transcription?.source === 'manual') {
      this.status.set('typed');
      return;
    }
    if (!transcription) {
      this.status.set('empty');
      return;
    }
    this.content.set(transcription.content);
    this.savedContent.set(transcription.content);
    this.spans.set([...transcription.uncertainSpans].sort((a, b) => a.start - b.start));
    this.selected.set(this.spans().length > 0 ? 0 : null);
    this.saveState.set('idle');
    this.status.set('ready');
  }

  private selectNextAfterResolving(resolvedIndex: number): void {
    const remaining = this.spans().length;
    this.selected.set(remaining === 0 ? null : Math.min(resolvedIndex, remaining - 1));
  }
}
