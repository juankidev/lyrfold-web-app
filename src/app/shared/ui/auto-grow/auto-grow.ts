import { afterNextRender, Directive, ElementRef, inject } from '@angular/core';

/**
 * Makes a textarea as tall as its text, so the page scrolls instead of the field.
 * (CSS `field-sizing: content` does the same, but made rendering crawl in Chrome while testing.)
 */
@Directive({
  selector: 'textarea[lyrAutoGrow]',
  host: { '(input)': 'resize()', '(window:resize)': 'resize()' },
})
export class AutoGrow {
  private readonly field = inject<ElementRef<HTMLTextAreaElement>>(ElementRef).nativeElement;

  constructor() {
    afterNextRender(() => this.resize());
  }

  /** Also call it after setting the value from code, which does not fire `input`. */
  resize(): void {
    // Measuring needs the field collapsed to its natural height. If the page got shorter even
    // for an instant, a user scrolled down would have the browser clamp the scroll position,
    // and the page would jump while they type. So the field's holder keeps its height meanwhile.
    const holder = this.field.parentElement;
    if (holder) holder.style.minHeight = `${holder.offsetHeight}px`;
    this.field.style.height = 'auto';
    this.field.style.height = `${this.field.scrollHeight}px`;
    if (holder) holder.style.minHeight = '';
  }
}
