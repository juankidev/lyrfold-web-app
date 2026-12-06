import { ChangeDetectionStrategy, Component, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';

import { Button } from '../../../../shared/ui/button/button';
import { FilterChips } from '../../../../shared/ui/filter-chips/filter-chips';
import { ManuscriptViewer } from '../../ui/manuscript-viewer/manuscript-viewer';
import { PoemBar, STATUS_TONES } from '../../ui/poem-bar/poem-bar';
import { SuggestionPanel } from '../../ui/suggestion-panel/suggestion-panel';
import { TranscribedText } from '../../ui/transcribed-text/transcribed-text';
import { ReviewStore } from './review.store';

type MobileView = 'manuscript' | 'transcription';

@Component({
  selector: 'lyr-review-page',
  imports: [RouterLink, TranslocoDirective, Button, FilterChips, ManuscriptViewer, PoemBar, TranscribedText, SuggestionPanel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './review.page.html',
  styleUrl: './review.page.scss',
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
