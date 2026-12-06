import { ChangeDetectionStrategy, Component, computed, effect, inject, input, untracked } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';

import { AutoGrow } from '../../../../shared/ui/auto-grow/auto-grow';
import { Button } from '../../../../shared/ui/button/button';
import { formatTime } from '../../../../shared/utils/format-date';
import { PoemStatus } from '../../data/transcription.model';
import { PageThumbnails } from '../../ui/page-thumbnails/page-thumbnails';
import { PoemBar, STATUS_TONES } from '../../ui/poem-bar/poem-bar';
import { VersionList } from '../../ui/version-list/version-list';
import { EditorStore } from './editor.store';

@Component({
  selector: 'lyr-editor-page',
  imports: [RouterLink, ReactiveFormsModule, TranslocoDirective, AutoGrow, Button, PoemBar, PageThumbnails, VersionList],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './editor.page.html',
  styleUrl: './editor.page.scss',
})
export class EditorPage {
  protected readonly store = inject(EditorStore);
  private readonly transloco = inject(TranslocoService);
  protected readonly tones = STATUS_TONES;
  protected readonly statuses: readonly PoemStatus[] = ['draft', 'in_review', 'completed', 'archived'];

  /** Poem id, bound from the route (`poems/:id/editor`). */
  readonly id = input.required<string>();

  /** The title field. It is saved when the user leaves it or presses Enter. */
  protected readonly title = new FormControl('', { nonNullable: true });

  /** The textarea. The store owns the text; this control only connects it to the field. */
  protected readonly text = new FormControl('', { nonNullable: true });

  private readonly lang = toSignal(this.transloco.langChanges$, { initialValue: this.transloco.getActiveLang() });
  protected readonly savedTime = computed(() => {
    const at = this.store.savedAt();
    return at ? formatTime(at, this.lang()) : '';
  });

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => this.store.load(id));
    });

    // Store -> field, when the loaded text arrives. Typing already matches, so this does nothing then.
    effect(() => {
      const content = this.store.status() === 'ready' ? this.store.content() : '';
      if (content !== this.text.value) this.text.setValue(content, { emitEvent: false });
    });

    // The title field shows the saved title, and follows it when it changes.
    effect(() => {
      const saved = this.store.poem()?.title ?? '';
      if (saved !== this.title.value) this.title.setValue(saved, { emitEvent: false });
    });

    // Field -> store, on every keystroke.
    this.text.valueChanges.pipe(takeUntilDestroyed()).subscribe((value) => this.store.edit(value));
  }

  protected commitTitle(): void {
    this.store.renameTitle(this.title.value);
  }

  protected onStatus(event: Event): void {
    this.store.setStatus((event.target as HTMLSelectElement).value as PoemStatus);
  }

  protected reload(): void {
    this.store.load(this.id());
  }
}
