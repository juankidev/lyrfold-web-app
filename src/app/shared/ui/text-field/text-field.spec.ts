import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { describe, expect, it } from 'vitest';

import { TextField } from './text-field';

@Component({
  imports: [TextField, ReactiveFormsModule],
  template: `<lyr-text-field [formControl]="control" label="Title" helper="Optional." placeholder="Untitled" />`,
})
class Host {
  readonly control = new FormControl('', { nonNullable: true });
}

function setup() {
  const fixture = TestBed.createComponent(Host);
  fixture.detectChanges();
  const input: HTMLInputElement = fixture.nativeElement.querySelector('input');
  return { fixture, input, control: fixture.componentInstance.control };
}

describe('TextField', () => {
  it('shows the form value and updates the form when the user types', () => {
    const { fixture, input, control } = setup();

    control.setValue('Marea');
    fixture.detectChanges();
    expect(input.value).toBe('Marea');

    input.value = 'Hilo de agua';
    input.dispatchEvent(new Event('input'));
    expect(control.value).toBe('Hilo de agua');
  });

  it('links the label and the helper text to the input', () => {
    const { fixture, input } = setup();
    const label: HTMLLabelElement = fixture.nativeElement.querySelector('label');
    const helper: HTMLElement = fixture.nativeElement.querySelector('.helper');

    expect(label.htmlFor).toBe(input.id);
    expect(input.getAttribute('aria-describedby')).toBe(helper.id);
  });

  it('follows the disabled state of the form control', () => {
    const { fixture, input, control } = setup();

    control.disable();
    fixture.detectChanges();

    expect(input.disabled).toBe(true);
  });

  it('marks the control as touched on blur', () => {
    const { input, control } = setup();

    input.dispatchEvent(new Event('blur'));

    expect(control.touched).toBe(true);
  });

  it('gives every field its own id', () => {
    const a = setup().input.id;
    const b = setup().input.id;

    expect(a).not.toBe(b);
  });
});
