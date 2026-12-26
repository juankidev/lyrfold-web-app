import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  output,
} from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';

import { IgnoredWord } from '../../data/transcription.model';

/** The words the author ignores, to take any of them back. */
@Component({
  selector: 'lyr-ignored-words-list',
  imports: [TranslocoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ignored-words-list.html',
  styleUrl: './ignored-words-list.scss',
})
export class IgnoredWordsList {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly words = input.required<readonly IgnoredWord[]>();
  /** The word to stop ignoring. */
  readonly removed = output<string>();

  /** Position of the button just used, until the list shows the change. */
  private leaving: number | null = null;

  constructor() {
    // The button used disappears with its word: the focus stays in the list.
    afterRenderEffect(() => {
      const words = this.words();
      const index = this.leaving;
      if (index === null) return;
      this.leaving = null;
      const list = this.host.nativeElement;
      const buttons = list.querySelectorAll<HTMLButtonElement>('button');
      const next = buttons[Math.min(index, words.length - 1)];
      (next ?? list.querySelector<HTMLElement>('.ignored'))?.focus();
    });
  }

  protected remove(word: string, index: number): void {
    this.leaving = index;
    this.removed.emit(word);
  }
}
