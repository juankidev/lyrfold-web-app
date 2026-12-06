import { ChangeDetectionStrategy, Component, computed, effect, inject, input, untracked } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';

import { AutoGrow } from '../../../shared/ui/auto-grow/auto-grow';
import { Button } from '../../../shared/ui/button/button';
import { formatTime } from '../../../shared/utils/format-date';
import { PoemStatus } from '../data/transcription.model';
import { PageThumbnails } from '../ui/page-thumbnails';
import { PoemBar, STATUS_TONES } from '../ui/poem-bar';
import { VersionList } from '../ui/version-list';
import { EditorStore } from './editor.store';

@Component({
  selector: 'lyr-editor-page',
  imports: [RouterLink, ReactiveFormsModule, TranslocoDirective, AutoGrow, Button, PoemBar, PageThumbnails, VersionList],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="editor" *transloco="let t; prefix: 'transcription'">
      @switch (store.status()) {
        @case ('loading') {
          <p class="state" role="status">{{ t('editor.loading') }}</p>
        }
        @case ('notFound') {
          <div class="state" role="alert">
            <p>{{ t('review.notFound') }}</p>
            <a routerLink="/">{{ t('review.back') }}</a>
          </div>
        }
        @case ('failed') {
          <div class="state" role="alert">
            <p>{{ t('editor.failed') }}</p>
            <button lyrButton variant="secondary" type="button" (click)="reload()">{{ t('review.retry') }}</button>
          </div>
        }
        @case ('empty') {
          <div class="state">
            <p>{{ t('editor.noText') }}</p>
            <a routerLink="/">{{ t('review.back') }}</a>
          </div>
        }
        @case ('ready') {
          @let poem = store.poem()!;
          <lyr-poem-bar
            [title]="poem.title || t('poem.untitled')"
            [statusLabel]="t('status.' + poem.status)"
            [statusTone]="tones[poem.status]"
            [backLabel]="t('review.back')"
          >
            <div class="actions">
              <a lyrButton variant="secondary" [routerLink]="['/poems', id(), 'export']">{{ t('editor.export') }}</a>
              <button lyrButton type="button" [disabled]="store.isFinal() || store.busy()" (click)="store.finalize()">
                {{ store.isFinal() ? t('editor.final') : t('editor.markFinal') }}
              </button>
            </div>
          </lyr-poem-bar>

          <div class="layout">
            <section class="writing">
              <p class="eyebrow">{{ t('editor.eyebrow', { number: store.current()?.versionNumber }) }}</p>
              <input
                class="poem-title"
                type="text"
                [formControl]="title"
                [attr.aria-label]="t('editor.titleLabel')"
                [placeholder]="t('poem.untitled')"
                (blur)="commitTitle()"
                (keydown.enter)="commitTitle()"
              />
              <textarea
                class="text"
                lyrAutoGrow
                rows="8"
                spellcheck="true"
                [formControl]="text"
                [attr.aria-label]="t('editor.textLabel')"
              ></textarea>

              <div class="feedback">
                <p class="note" role="status">
                  @if (store.finalizeFailed()) {
                    {{ t('editor.finalizeFailed') }}
                  } @else if (store.saveState() === 'error') {
                    {{ t('editor.saveFailed') }}
                  } @else if (store.saveState() === 'saving') {
                    {{ t('editor.saving') }}
                  } @else if (store.dirty()) {
                    {{ t('editor.pendingSave') }}
                  } @else if (store.savedAt()) {
                    {{ t('editor.savedAt', { time: savedTime() }) }}
                  }
                </p>
                @if (store.poemProblem()) {
                  <p class="note" role="alert">{{ t('editor.poemFailed') }}</p>
                }
                @if (store.saveState() === 'error' && store.dirty()) {
                  <button lyrButton variant="ghost" type="button" (click)="store.saveNow()">{{ t('review.retry') }}</button>
                }
              </div>
            </section>

            <aside class="side">
              <section>
                <h2>{{ t('editor.status') }}</h2>
                <select class="select" [attr.aria-label]="t('editor.statusLabel')" (change)="onStatus($event)">
                  @for (status of statuses; track status) {
                    <option [value]="status" [selected]="status === poem.status">{{ t('status.' + status) }}</option>
                  }
                </select>
              </section>
              <section>
                <h2>{{ t('editor.manuscript') }}</h2>
                <lyr-page-thumbnails [pages]="store.pages()" />
              </section>
              <section>
                <h2>{{ t('editor.versions') }}</h2>
                <lyr-version-list [versions]="store.versions()" [currentId]="store.current()?.id ?? null" />
              </section>
            </aside>
          </div>
        }
      }
    </div>
  `,
  styles: `
    .editor {
      max-width: 1440px;
      margin: 0 auto;
    }
    .state {
      margin: 0;
      padding: var(--space-64) var(--space-48);
      color: var(--color-text-secondary);
    }
    .actions {
      display: flex;
      gap: var(--space-12);
    }
    .layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 360px;
    }
    .writing {
      display: flex;
      flex-direction: column;
      gap: var(--space-24);
      width: 100%;
      max-width: 696px; /* 600px of text plus the horizontal padding */
      margin: 0 auto;
      padding: var(--space-64) var(--space-48);
      box-sizing: border-box;
    }
    .eyebrow {
      margin: 0;
      color: var(--color-text-accent);
      font: 500 12px/1.3 var(--font-ui);
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }
    .poem-title {
      display: block;
      box-sizing: border-box;
      width: 100%;
      margin: 0;
      padding: var(--space-4) 0 var(--space-12);
      border: 0;
      border-bottom: 1px solid var(--color-border-subtle);
      background: transparent;
      font: 400 40px/1.2 var(--font-display);
      color: var(--color-text-primary);
    }
    .poem-title::placeholder {
      color: var(--color-text-secondary);
    }
    .poem-title:focus-visible {
      outline: 2px solid var(--color-accent-default);
      outline-offset: 4px;
      border-radius: var(--radius-sm);
    }
    .select {
      padding: var(--space-8) var(--space-12);
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-md);
      background: var(--color-bg-surface);
      color: var(--color-text-primary);
      font: 400 14px/1.4 var(--font-ui);
    }
    .select:focus-visible {
      outline: 2px solid var(--color-accent-default);
      outline-offset: 2px;
    }
    .text {
      display: block;
      box-sizing: border-box;
      width: 100%;
      min-height: 240px;
      margin: 0;
      padding: 0;
      border: 0;
      border-radius: var(--radius-sm);
      background: transparent;
      color: var(--color-text-primary);
      font: 400 20px/32px var(--font-poem);
      resize: none;
    }
    .text:focus-visible {
      outline: 2px solid var(--color-accent-default);
      outline-offset: 6px;
    }
    .feedback {
      display: flex;
      align-items: center;
      gap: var(--space-12);
      min-height: 24px;
    }
    .note {
      margin: 0;
      color: var(--color-text-secondary);
      font-size: 12px;
    }
    .side {
      display: flex;
      flex-direction: column;
      gap: var(--space-32);
      padding: var(--space-32);
      border-left: 1px solid var(--color-border-subtle);
    }
    .side section {
      display: flex;
      flex-direction: column;
      gap: var(--space-16);
    }
    h2 {
      font-size: 22px;
      line-height: 1.4;
    }
    @media (max-width: 960px) {
      .layout {
        grid-template-columns: minmax(0, 1fr);
      }
      .side {
        border-left: 0;
        border-top: 1px solid var(--color-border-subtle);
      }
    }
    @media (max-width: 640px) {
      .writing {
        padding: var(--space-24) var(--space-16);
      }
      .poem-title {
        font-size: 28px;
      }
      .actions > * {
        flex: 1;
      }
      .side {
        padding: var(--space-24) var(--space-16);
      }
    }
  `,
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
