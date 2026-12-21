import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { FilePicker } from './file-picker';

@Component({
  imports: [FilePicker],
  template: `<button
    type="button"
    lyrFilePicker="image/png,image/jpeg"
    multiple
    capture="environment"
    (filesPicked)="picked = $event"
  >
    Pick
  </button>`,
})
class Host {
  picked: File[] = [];
}

describe('FilePicker', () => {
  afterEach(() => vi.restoreAllMocks());

  /** Captures the input the directive creates and "clicks" it like a browser would. */
  function openChooser() {
    const created: HTMLInputElement[] = [];
    const createElement = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      const element = createElement(tag);
      if (element instanceof HTMLInputElement) {
        vi.spyOn(element, 'click').mockImplementation(() => undefined);
        created.push(element);
      }
      return element;
    });
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    fixture.nativeElement.querySelector('button').click();
    return { chooser: created[0], host: fixture.componentInstance };
  }

  function choose(chooser: HTMLInputElement, files: File[]): void {
    Object.defineProperty(chooser, 'files', { value: files, configurable: true });
    chooser.dispatchEvent(new Event('change'));
  }

  it('opens a file chooser configured from its inputs', () => {
    const { chooser } = openChooser();

    expect(chooser.type).toBe('file');
    expect(chooser.accept).toBe('image/png,image/jpeg');
    expect(chooser.multiple).toBe(true);
    expect(chooser.getAttribute('capture')).toBe('environment');
  });

  it('emits the chosen files', () => {
    const { chooser, host } = openChooser();
    const file = new File(['x'], 'page.png', { type: 'image/png' });

    choose(chooser, [file]);

    expect(host.picked).toEqual([file]);
  });

  it('emits nothing when the user cancels', () => {
    const { chooser, host } = openChooser();

    choose(chooser, []);

    expect(host.picked).toEqual([]);
  });
});
