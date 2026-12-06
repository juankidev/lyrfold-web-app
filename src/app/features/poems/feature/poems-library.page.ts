import { ChangeDetectionStrategy, Component, inject, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';

import { Button } from '../../../shared/ui/button/button';
import { FilterChips } from '../../../shared/ui/filter-chips/filter-chips';
import { SearchField } from '../../../shared/ui/search-field/search-field';
import { PoemCard } from '../ui/poem-card';
import { PoemsLibraryStore, StatusFilter } from './poems-library.store';

@Component({
  selector: 'lyr-poems-library-page',
  imports: [TranslocoDirective, Button, FilterChips, SearchField, PoemCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="library" *transloco="let t; prefix: 'poems'">
      <div class="title-row">
        <div class="heading">
          <h1>{{ t('library.title') }}</h1>
          @if (!store.loading() && !store.error()) {
            <p class="summary">
              {{ t('library.count', { count: store.total() }) }}
              @if (store.inReviewCount() > 0) {
                · {{ t('library.inReview', { count: store.inReviewCount() }) }}
              }
            </p>
          }
        </div>
        <lyr-search-field
          class="search"
          [label]="t('library.search.label')"
          [placeholder]="t('library.search.placeholder')"
          [value]="store.query()"
          (valueChange)="store.setQuery($event)"
        />
      </div>

      @let filters =
        [
          { value: 'all', label: t('library.filters.all') },
          { value: 'draft', label: t('status.draft') },
          { value: 'in_review', label: t('status.in_review') },
          { value: 'completed', label: t('status.completed') },
          { value: 'archived', label: t('status.archived') },
        ];
      <lyr-filter-chips
        [options]="filters"
        [active]="store.status()"
        [label]="t('library.filters.label')"
        (changed)="onStatusChange($event)"
      />

      <p class="notice" role="status">
        @if (store.notice(); as notice) {
          {{ t('library.notice.' + notice) }}
        }
      </p>
      @if (store.actionError(); as action) {
        <p class="state" role="alert">{{ t('library.actionError.' + action) }}</p>
      }

      @if (store.loading()) {
        <p class="state" role="status">{{ t('library.loading') }}</p>
      } @else if (store.error()) {
        <div class="state" role="alert">
          <p>{{ t('library.error') }}</p>
          <button lyrButton variant="secondary" type="button" (click)="store.load()">{{ t('library.retry') }}</button>
        </div>
      } @else if (store.visible().length === 0) {
        <p class="state">
          {{ store.isFiltering() ? t('library.noResults') : t('library.empty') }}
        </p>
      } @else {
        <ul class="grid">
          @for (poem of store.visible(); track poem.id) {
            <li>
              <lyr-poem-card
                [poem]="poem"
                [busy]="store.busyId() === poem.id"
                (opened)="open($event)"
                (archived)="store.archive($event)"
                (restored)="store.restore($event)"
                (removed)="store.remove($event)"
              />
            </li>
          }
        </ul>
      }
    </section>
  `,
  styles: `
    .library {
      display: flex;
      flex-direction: column;
      gap: var(--space-32);
      max-width: 1440px; /* matches the 1440 design frame; centered on wider screens */
      margin: 0 auto;
      padding: var(--space-64) var(--space-48) var(--space-96);
    }
    .title-row {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: var(--space-32);
    }
    h1 {
      font-size: 40px;
      line-height: 1.2;
    }
    .summary,
    .state {
      margin: var(--space-8) 0 0;
      color: var(--color-text-secondary);
    }
    .search {
      flex: 0 1 360px;
    }
    .notice {
      min-height: 1.5em; /* keeps the layout still when the message appears */
      margin: 0;
      color: var(--color-text-secondary);
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
      gap: var(--space-24);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    @media (max-width: 640px) {
      .library {
        padding: var(--space-24) var(--space-16) var(--space-48);
        gap: var(--space-24);
      }
      .title-row {
        flex-direction: column;
        align-items: stretch;
        gap: var(--space-16);
      }
      .search {
        flex: none;
      }
      h1 {
        font-size: 28px;
      }
      .grid {
        grid-template-columns: 1fr;
        gap: var(--space-12);
      }
    }
  `,
})
export class PoemsLibraryPage implements OnInit {
  protected readonly store = inject(PoemsLibraryStore);
  private readonly router = inject(Router);

  ngOnInit(): void {
    this.store.load();
  }

  /** Opens the review screen. Only the URL is shared with the transcription feature. */
  protected open(poemId: string): void {
    void this.router.navigate(['/poems', poemId, 'review']);
  }

  protected onStatusChange(value: string): void {
    // Chip values come from the options built in the template, so they are valid filters.
    this.store.setStatus(value as StatusFilter);
  }
}
