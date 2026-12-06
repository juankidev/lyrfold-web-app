import { ChangeDetectionStrategy, Component, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';

import { Button } from '../../../shared/ui/button/button';
import { FilterChips } from '../../../shared/ui/filter-chips/filter-chips';
import { ManuscriptViewer } from '../ui/manuscript-viewer';
import { PoemBar, STATUS_TONES } from '../ui/poem-bar';
import { SuggestionPanel } from '../ui/suggestion-panel';
import { TranscribedText } from '../ui/transcribed-text';
import { ReviewStore } from './review.store';

type MobileView = 'manuscript' | 'transcription';

@Component({
  selector: 'lyr-review-page',
  imports: [RouterLink, TranslocoDirective, Button, FilterChips, ManuscriptViewer, PoemBar, TranscribedText, SuggestionPanel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="review" *transloco="let t; prefix: 'transcription'">
      @switch (store.status()) {
        @case ('loading') {
          <p class="state" role="status">{{ t('review.loading') }}</p>
        }
        @case ('notFound') {
          <div class="state" role="alert">
            <p>{{ t('review.notFound') }}</p>
            <a routerLink="/">{{ t('review.back') }}</a>
          </div>
        }
        @case ('failed') {
          <div class="state" role="alert">
            <p>{{ t('review.failed') }}</p>
            <button lyrButton variant="secondary" type="button" (click)="store.retry()">{{ t('review.retry') }}</button>
          </div>
        }
        @case ('empty') {
          <div class="state">
            <p>{{ t('review.noTranscription') }}</p>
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
              <button lyrButton variant="ghost" type="button" [disabled]="!store.dirty() || store.saveState() === 'saving'" (click)="store.save()">
                {{ t('review.save') }}
              </button>
              @if (store.isReviewed()) {
                <a lyrButton variant="primary" [routerLink]="['/poems', id(), 'editor']">{{ t('review.openEditor') }}</a>
              } @else {
                <button lyrButton variant="primary" type="button" [disabled]="store.saveState() === 'saving'" (click)="store.markReviewed()">
                  {{ t('review.markReviewed') }}
                </button>
              }
            </div>
          </lyr-poem-bar>

          @let views =
            [
              { value: 'manuscript', label: t('review.tabs.manuscript') },
              { value: 'transcription', label: t('review.tabs.transcription') },
            ];
          <lyr-filter-chips class="tabs" [options]="views" [active]="view()" [label]="t('review.tabs.label')" (changed)="onViewChange($event)" />

          <div class="main">
            <section class="pane" [class.inactive]="view() !== 'manuscript'">
              <h2 class="overline">{{ t('review.manuscriptTitle') }}</h2>
              <lyr-manuscript-viewer [pages]="store.pages()" [activeId]="store.activePageId()" (selected)="store.selectPage($event)" />
            </section>

            <section class="pane" [class.inactive]="view() !== 'transcription'">
              <div class="pane-head">
                <h2 class="overline">{{ t('review.transcriptionTitle') }}</h2>
                <p class="legend">
                  @if (store.pendingCount() > 0) {
                    <span class="dot" aria-hidden="true"></span>
                  }
                  {{ t('review.pending', { count: store.pendingCount() }) }}
                </p>
              </div>

              <div class="card">
                <lyr-transcribed-text class="text" [stanzas]="store.stanzas()" [selected]="store.selected()" (picked)="store.select($event)" />
                @if (store.selectedSpan(); as span) {
                  <lyr-suggestion-panel class="side" [word]="store.selectedWord()!" [alternatives]="span.alternatives" (accepted)="store.accept($event)" (kept)="store.keep()" />
                }
              </div>

              <p class="note">{{ t('review.note') }}</p>
              <p class="note feedback" role="status">
                @if (store.saveState() === 'error') {
                  {{ t('review.saveFailed') }}
                } @else if (store.isReviewed()) {
                  {{ t('review.reviewedDone') }}
                } @else if (store.saveState() === 'saved' && !store.dirty()) {
                  {{ t('review.saved') }}
                }
              </p>
            </section>
          </div>
        }
      }
    </div>
  `,
  styles: `
    .review {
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
    .tabs {
      display: none;
    }
    .main {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: var(--space-32);
      padding: var(--space-32) var(--space-48);
    }
    .pane {
      display: flex;
      flex-direction: column;
      gap: var(--space-16);
      min-width: 0;
    }
    .pane-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-12);
    }
    .overline {
      margin: 0;
      color: var(--color-text-secondary);
      font: 500 12px/1.5 var(--font-ui);
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }
    .legend {
      display: flex;
      align-items: center;
      gap: var(--space-8);
      margin: 0;
      color: var(--color-text-secondary);
      font-size: 14px;
    }
    .dot {
      width: 12px;
      height: 12px;
      border: 2px solid var(--color-uncertain-underline);
      border-radius: var(--radius-sm);
      background: var(--color-uncertain-bg);
    }
    .card {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-start;
      gap: var(--space-24);
      padding: var(--space-48);
      border: 1px solid var(--color-border-subtle);
      border-radius: var(--radius-lg);
      background: var(--color-bg-surface);
    }
    .text {
      flex: 1 1 240px;
      min-width: 0;
    }
    .side {
      flex: 0 0 320px;
      max-width: 100%;
    }
    .note {
      margin: 0;
      color: var(--color-text-secondary);
      font-size: 12px;
    }
    .feedback:empty {
      display: none;
    }
    @media (max-width: 640px) {
      .actions > * {
        flex: 1;
      }
      .tabs {
        display: block;
        padding: var(--space-4) var(--space-16) var(--space-12);
      }
      .main {
        display: block;
        padding: 0 var(--space-16) var(--space-24);
      }
      .pane.inactive {
        display: none;
      }
      .card {
        padding: var(--space-24);
      }
      .side {
        flex-basis: 100%;
      }
    }
  `,
})
export class ReviewPage {
  protected readonly store = inject(ReviewStore);
  protected readonly tones = STATUS_TONES;

  /** Poem id, bound from the route (`poems/:id/review`). */
  readonly id = input.required<string>();

  /** On narrow screens only one pane is visible at a time. */
  protected readonly view = signal<MobileView>('transcription');

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => this.store.load(id));
    });
  }

  protected onViewChange(value: string): void {
    this.view.set(value === 'manuscript' ? 'manuscript' : 'transcription');
  }
}
