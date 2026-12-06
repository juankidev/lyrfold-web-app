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
    this.field.style.height = 'auto';
    this.field.style.height = `${this.field.scrollHeight}px`;
  }
}
