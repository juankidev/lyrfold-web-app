import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';

import { FilePicker } from '../file-picker/file-picker';

/** Dashed target: drop files on it, or press it to choose them. One real button, so it works by keyboard. */
@Component({
  selector: 'lyr-file-drop-zone',
  imports: [FilePicker],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './file-drop-zone.html',
  styleUrl: './file-drop-zone.scss',
})
export class FileDropZone {
  readonly label = input.required<string>();
  /** Shown while a file is being dragged over the zone. */
  readonly overLabel = input.required<string>();
  readonly accept = input('');
  readonly multiple = input(false);
  readonly filesPicked = output<File[]>();

  protected readonly over = signal(false);

  protected onDragOver(event: DragEvent): void {
    event.preventDefault(); // required, or the browser refuses the drop
    this.over.set(true);
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.over.set(false);
    const files = Array.from(event.dataTransfer?.files ?? []);
    if (files.length > 0) this.filesPicked.emit(files);
  }
}
