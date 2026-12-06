import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { FileDropZone } from './file-drop-zone';

function dragEvent(type: string, files: File[] = []): DragEvent {
  const event = new Event(type, { bubbles: true, cancelable: true }) as DragEvent;
  Object.defineProperty(event, 'dataTransfer', { value: { files } });
  return event;
}

describe('FileDropZone', () => {
  let fixture: ComponentFixture<FileDropZone>;
  let picked: File[][];

  const zone = (): HTMLButtonElement => fixture.nativeElement.querySelector('button');

  beforeEach(() => {
    fixture = TestBed.createComponent(FileDropZone);
    fixture.componentRef.setInput('label', 'Drop a photo here');
    fixture.componentRef.setInput('overLabel', 'Drop to add');
    picked = [];
    fixture.componentInstance.filesPicked.subscribe((files) => picked.push(files));
    fixture.detectChanges();
  });

  it('shows its label', () => {
    expect(zone().textContent).toContain('Drop a photo here');
  });

  it('emits the dropped files', () => {
    const file = new File(['x'], 'page.png', { type: 'image/png' });

    zone().dispatchEvent(dragEvent('drop', [file]));

    expect(picked).toEqual([[file]]);
  });

  it('allows the drop by cancelling dragover, and says so while a file is over it', () => {
    const over = dragEvent('dragover');

    zone().dispatchEvent(over);
    fixture.detectChanges();

    expect(over.defaultPrevented).toBe(true);
    expect(zone().textContent).toContain('Drop to add');

    zone().dispatchEvent(dragEvent('dragleave'));
    fixture.detectChanges();

    expect(zone().textContent).toContain('Drop a photo here');
  });

  it('ignores a drop that carries no files', () => {
    zone().dispatchEvent(dragEvent('drop', []));

    expect(picked).toEqual([]);
  });
});
