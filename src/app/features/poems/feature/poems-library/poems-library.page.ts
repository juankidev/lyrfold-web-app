import { ChangeDetectionStrategy, Component, inject, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';

import { Button } from '../../../../shared/ui/button/button';
import { FilterChips } from '../../../../shared/ui/filter-chips/filter-chips';
import { SearchField } from '../../../../shared/ui/search-field/search-field';
import { EmptyLibrary } from '../../ui/empty-library/empty-library';
import { PoemCard } from '../../ui/poem-card/poem-card';
import { PoemsLibraryStore, StatusFilter } from './poems-library.store';

@Component({
  selector: 'lyr-poems-library-page',
  imports: [TranslocoDirective, Button, FilterChips, SearchField, PoemCard, EmptyLibrary],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './poems-library.page.html',
  styleUrl: './poems-library.page.scss',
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
