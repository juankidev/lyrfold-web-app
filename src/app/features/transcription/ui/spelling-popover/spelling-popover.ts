import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';

/**
 * The warning of a marked word: its suggestions, to pick one or leave the word as it is. It never
 * changes anything by itself.
 */
@Component({
  selector: 'lyr-spelling-popover',
  imports: [TranslocoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './spelling-popover.html',
  styleUrl: './spelling-popover.scss',
  host: {
    '(focusout)': 'onFocusOut($event)',
    '(document:pointerdown)': 'onPointerDown($event)',
  },
})
export class SpellingPopover {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  /** The marked word. */
  readonly word = input.required<string>();
  /** Null while they are being looked for. */
  readonly suggestions = input.required<readonly string[] | null>();
  /** Language of the word and its suggestions. */
  readonly language = input.required<string>();
  /** True when it was opened without a pointer, so the keyboard has to reach it. */
  readonly takesFocus = input(false);

  readonly chosen = output<string>();
  /** The author wants the word left alone, here and in every poem. */
  readonly ignored = output<void>();
  /** True when the focus should go back to the text. */
  readonly closed = output<boolean>();

  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');

  constructor() {
    afterRenderEffect(() => {
      this.word();
      this.suggestions();
      const dialog = this.dialog()?.nativeElement;
      if (!dialog || !this.takesFocus()) return;
      const active = document.activeElement;
      // Not while the author is already going through the suggestions or the close button.
      if (active !== dialog && this.host.nativeElement.contains(active)) return;
      (dialog.querySelector<HTMLElement>('.suggestion') ?? dialog).focus();
    });
  }

  protected onFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget as Node | null;
    if (next && !this.host.nativeElement.contains(next)) this.closed.emit(false);
  }

  protected onPointerDown(event: Event): void {
    if (!this.host.nativeElement.contains(event.target as Node)) this.closed.emit(false);
  }
}
