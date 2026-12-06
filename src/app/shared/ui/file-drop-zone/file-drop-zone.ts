import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';

import { FilePicker } from '../file-picker/file-picker';

/** Dashed target: drop files on it, or press it to choose them. One real button, so it works by keyboard. */
@Component({
  selector: 'lyr-file-drop-zone',
  imports: [FilePicker],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      class="zone"
      [class.over]="over()"
      [lyrFilePicker]="accept()"
      [multiple]="multiple()"
      (filesPicked)="filesPicked.emit($event)"
      (dragover)="onDragOver($event)"
      (dragleave)="over.set(false)"
      (drop)="onDrop($event)"
    >
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
        <path d="M12 16V4m0 0L7 9m5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
      <span>{{ over() ? overLabel() : label() }}</span>
    </button>
  `,
  styles: `
    :host {
      display: block;
    }
    .zone {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--space-8);
      width: 100%;
      padding: var(--space-24);
      border: 1px dashed var(--color-border-strong);
      border-radius: var(--radius-lg);
      background: transparent;
      color: var(--color-text-secondary);
      font: 400 14px/1.5 var(--font-ui);
      text-align: center;
      cursor: pointer;
    }
    .zone:hover,
    .zone.over {
      border-color: var(--color-accent-default);
      background: var(--color-bg-surface);
      color: var(--color-text-accent);
    }
    .zone:focus-visible {
      outline: 2px solid var(--color-focus-ring);
      outline-offset: 2px;
    }
  `,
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
