import { booleanAttribute, Directive, input, output } from '@angular/core';

/**
 * Turns any button into a file chooser, without a hidden `<input>` in the template.
 *
 * `<button lyrButton lyrFilePicker="image/jpeg,image/png" multiple (filesPicked)="add($event)">`
 * `capture="environment"` asks phones to open the camera instead of the gallery.
 */
@Directive({
  selector: '[lyrFilePicker]',
  host: { '(click)': 'open()' },
})
export class FilePicker {
  /** Accepted MIME types, as for `<input accept>`. */
  readonly accept = input('', { alias: 'lyrFilePicker' });
  readonly multiple = input(false, { transform: booleanAttribute });
  readonly capture = input<'environment' | 'user' | null>(null);
  readonly filesPicked = output<File[]>();

  protected open(): void {
    const chooser = document.createElement('input');
    chooser.type = 'file';
    chooser.accept = this.accept();
    chooser.multiple = this.multiple();
    const capture = this.capture();
    if (capture) chooser.setAttribute('capture', capture);
    chooser.addEventListener('change', () => {
      const files = Array.from(chooser.files ?? []);
      if (files.length > 0) this.filesPicked.emit(files);
    });
    chooser.click();
  }
}
