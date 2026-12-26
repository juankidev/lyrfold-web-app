import { HttpErrorResponse } from '@angular/common/http';
import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  catchError,
  concat,
  concatMap,
  debounceTime,
  defer,
  EMPTY,
  finalize as onFinally,
  forkJoin,
  map,
  Observable,
  of,
  Subject,
  switchMap,
  tap,
} from 'rxjs';

import {
  ManuscriptPagesClient,
  ReviewPoemClient,
  TranscriptionClient,
} from '../../data/review/review.clients';
import { SpellLanguage } from '../../../../shared/spell-check/spell-checker';
import { FormatSpan, normalizeSpans, sameSpans } from '../../../../shared/utils/rich-text';
import { PoemPatchDto } from '../../data/transcription.dto';
import {
  ManuscriptPage,
  PoemStatus,
  ReviewPoem,
  Transcription,
} from '../../data/transcription.model';

export type EditorStatus = 'loading' | 'ready' | 'notFound' | 'failed';
export type EditorSaveState = 'idle' | 'saving' | 'saved' | 'error';

/** How long the user must stop typing before the text is saved. */
export const AUTOSAVE_MS = 1200;

/** State of the poem editor. Provided by the route, so it lives and dies with it. */
@Injectable()
export class EditorStore {
  private readonly poems = inject(ReviewPoemClient);
  private readonly pagesClient = inject(ManuscriptPagesClient);
  private readonly transcriptions = inject(TranscriptionClient);
  private readonly destroyRef = inject(DestroyRef);

  private readonly autosave = new Subject<void>();

  readonly status = signal<EditorStatus>('loading');
  readonly poem = signal<ReviewPoem | null>(null);
  readonly pages = signal<readonly ManuscriptPage[]>([]);
  /** Every version of the transcription, newest first. */
  readonly versions = signal<readonly Transcription[]>([]);

  private readonly currentId = signal<string | null>(null);
  /** The text the user is editing, and the last text the server confirmed. */
  readonly content = signal('');
  private readonly savedContent = signal('');
  /** The formatting spans of the text, and the last ones the server confirmed. */
  readonly spans = signal<readonly FormatSpan[]>([]);
  private readonly savedSpans = signal<readonly FormatSpan[]>([]);

  readonly saveState = signal<EditorSaveState>('idle');
  readonly savedAt = signal<Date | null>(null);
  readonly finalizing = signal(false);
  readonly finalizeFailed = signal(false);
  /** True when the last change to the title or status could not be saved. */
  readonly poemProblem = signal(false);

  readonly current = computed(() => this.versions().find((v) => v.id === this.currentId()) ?? null);
  readonly isFinal = computed(() => this.current()?.status === 'final');
  readonly dirty = computed(
    () => this.content() !== this.savedContent() || !sameSpans(this.spans(), this.savedSpans()),
  );
  /** True while a request that changes the poem is running. */
  readonly busy = computed(() => this.saveState() === 'saving' || this.finalizing());

  constructor() {
    this.autosave
      .pipe(
        debounceTime(AUTOSAVE_MS),
        // One request at a time, and each one sends the newest text and the newest version id.
        concatMap(() => this.save().pipe(catchError(() => EMPTY))),
        takeUntilDestroyed(),
      )
      .subscribe();

    // Leaving the screen must not lose the last words typed.
    this.destroyRef.onDestroy(() => {
      const current = this.current();
      if (this.status() === 'ready' && current && this.dirty()) {
        this.transcriptions
          .save(current.id, { content: this.content(), formatSpans: this.spans() })
          .subscribe({ error: () => undefined });
      }
    });
  }

  load(poemId: string): void {
    this.status.set('loading');
    forkJoin({
      poem: this.poems.get(poemId),
      pages: this.pagesClient.list(poemId),
      // A poem with no version yet is a poem written from scratch: ask for its first (empty) one.
      // The API makes that call idempotent, so a retry or a second tab never creates two.
      versions: this.transcriptions
        .list(poemId)
        .pipe(
          switchMap((list) =>
            list.length > 0
              ? of(list)
              : this.transcriptions.startManual(poemId).pipe(map((first) => [first])),
          ),
        ),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ poem, pages, versions }) => {
          this.poem.set(poem);
          this.pages.set(pages);
          this.versions.set(versions);
          const newest = versions[0];
          this.currentId.set(newest.id);
          this.content.set(newest.content);
          this.savedContent.set(newest.content);
          // Merged like the editor gives them back, so only a real change makes the text dirty.
          const spans = normalizeSpans(newest.content, newest.formatSpans);
          this.spans.set(spans);
          this.savedSpans.set(spans);
          this.saveState.set('idle');
          this.status.set('ready');
        },
        error: (error: unknown) =>
          this.status.set(
            error instanceof HttpErrorResponse && error.status === 404 ? 'notFound' : 'failed',
          ),
      });
  }

  /** Renames the poem. An empty title is allowed: the screens show a translated "Untitled". */
  renameTitle(title: string): void {
    const next = title.trim();
    if (!this.poem() || next === this.poem()!.title) return;
    this.updatePoem({ title: next });
  }

  setStatus(status: PoemStatus): void {
    if (!this.poem() || status === this.poem()!.status) return;
    this.updatePoem({ status });
  }

  /**
   * Chooses the language the poem's spelling is checked in. It applies at once, and only the
   * language changes, so a late answer can not bring back an older title or status.
   */
  setLanguage(language: SpellLanguage): void {
    const poem = this.poem();
    if (!poem || language === poem.language) return;
    this.poemProblem.set(false);
    this.patchLanguage(language);
    this.poems
      .update(poem.id, { language })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        error: () => {
          if (this.poem()?.language === language) this.patchLanguage(poem.language);
          this.poemProblem.set(true);
        },
      });
  }

  private patchLanguage(language: SpellLanguage | null): void {
    this.poem.update((poem) => (poem ? { ...poem, language } : poem));
  }

  /** The text and its formatting changed. Without `spans`, the formatting stays as it is. */
  edit(content: string, spans: readonly FormatSpan[] = this.spans()): void {
    if (this.status() !== 'ready') return;
    this.content.set(content);
    this.spans.set(spans);
    this.autosave.next();
  }

  /** Saves now instead of waiting for the user to stop typing, for example after a failure. */
  saveNow(): void {
    this.save()
      .pipe(
        catchError(() => EMPTY),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe();
  }

  /** Saves what is pending, then marks the version as the poem's final text. */
  finalize(): void {
    const current = this.current();
    if (!current || this.isFinal() || this.busy()) return;
    this.finalizing.set(true);
    this.finalizeFailed.set(false);
    concat(
      this.save(),
      defer(() => this.transcriptions.finalize(this.currentId()!)),
    )
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        onFinally(() => this.finalizing.set(false)),
      )
      .subscribe({
        next: (result) => {
          // The save step emits nothing; only the finalized version reaches here.
          this.upsert(result);
          // ASSUMPTION: a poem with a final text is completed (see the architecture decisions).
          this.poem.update((poem) => (poem ? { ...poem, status: 'completed' } : poem));
        },
        error: () => this.finalizeFailed.set(true),
      });
  }

  private updatePoem(patch: PoemPatchDto): void {
    const poem = this.poem();
    if (!poem) return;
    this.poemProblem.set(false);
    this.poems
      .update(poem.id, patch)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        // The language is set on its own (`setLanguage`); this answer may predate it.
        next: (updated) =>
          this.poem.update((current) => ({
            ...updated,
            language: current?.language ?? updated.language,
          })),
        error: () => this.poemProblem.set(true), // the screen keeps showing what is saved
      });
  }

  /** Sends the pending text, if any. Errors are reported through `saveState` and re-thrown. */
  private save(): Observable<never> {
    return defer(() => {
      const current = this.current();
      const content = this.content();
      const spans = this.spans();
      if (!current || !this.dirty()) return EMPTY;
      this.saveState.set('saving');
      return this.transcriptions.save(current.id, { content, formatSpans: spans }).pipe(
        tap({
          next: (saved) => {
            this.upsert(saved);
            this.savedContent.set(content);
            this.savedSpans.set(spans);
            this.savedAt.set(new Date());
            this.saveState.set('saved');
          },
          error: () => this.saveState.set('error'), // the text stays in the editor, nothing is lost
        }),
        concatMap(() => EMPTY),
      );
    });
  }

  private upsert(saved: Transcription): void {
    const others = this.versions().filter((v) => v.id !== saved.id);
    this.versions.set([saved, ...others].sort((a, b) => b.versionNumber - a.versionNumber));
    this.currentId.set(saved.id);
  }
}
