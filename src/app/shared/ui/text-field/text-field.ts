import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  forwardRef,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

let nextId = 0;

/** Labelled single-line text input that works with Reactive Forms (`formControlName`). */
@Component({
  selector: 'lyr-text-field',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => TextField), multi: true }],
  templateUrl: './text-field.html',
  styleUrl: './text-field.scss',
})
export class TextField implements ControlValueAccessor {
  readonly label = input.required<string>();
  readonly helper = input('');
  readonly placeholder = input('');

  private readonly native = viewChild.required<ElementRef<HTMLInputElement>>('native');

  protected readonly id = `lyr-text-field-${nextId++}`;
  protected readonly helperId = `${this.id}-helper`;
  protected readonly value = signal('');
  protected readonly disabled = signal(false);

  private onChange: (value: string) => void = () => undefined;
  protected onTouched: () => void = () => undefined;

  focus(): void {
    this.native().nativeElement.focus();
  }

  writeValue(value: string | null): void {
    this.value.set(value ?? '');
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
  }

  protected onInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.value.set(value);
    this.onChange(value);
  }
}
