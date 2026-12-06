import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { AutoGrow } from './auto-grow';

@Component({ imports: [AutoGrow], template: `<textarea lyrAutoGrow></textarea>` })
class Host {}

describe('AutoGrow', () => {
  function setup() {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const field: HTMLTextAreaElement = fixture.nativeElement.querySelector('textarea');
    // jsdom has no layout: pretend the content is as tall as its line count times 32px.
    Object.defineProperty(field, 'scrollHeight', { configurable: true, get: () => field.value.split('\n').length * 32 });
    return field;
  }

  it('follows the height of the text while the user types', () => {
    const field = setup();

    field.value = 'one\ntwo\nthree';
    field.dispatchEvent(new Event('input'));

    expect(field.style.height).toBe('96px');
  });

  it('shrinks again when text is removed', () => {
    const field = setup();
    field.value = 'one\ntwo\nthree';
    field.dispatchEvent(new Event('input'));

    field.value = 'one';
    field.dispatchEvent(new Event('input'));

    expect(field.style.height).toBe('32px');
  });
});
