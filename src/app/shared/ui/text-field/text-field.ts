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
  template: `
    <div class="field">
      <label class="label" [for]="id">{{ label() }}</label>
      <input
        #native
        class="input"
        type="text"
        [id]="id"
        [value]="value()"
        [placeholder]="placeholder()"
        [disabled]="disabled()"
        [attr.aria-describedby]="helper() ? helperId : null"
        (input)="onInput($event)"
        (blur)="onTouched()"
      />
      @if (helper()) {
        <p class="helper" [id]="helperId">{{ helper() }}</p>
      }
    </div>
  `,
  styles: `
    .field {
      display: flex;
      flex-direction: column;
      gap: var(--space-8);
    }
    .label {
      font: 500 14px/1.5 var(--font-ui);
      color: var(--color-text-primary);
    }
    .input {
      padding: var(--space-12) var(--space-16);
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-md);
      background: var(--color-bg-surface);
      color: var(--color-text-primary);
      font: 400 16px/1.5 var(--font-ui);
    }
    .input::placeholder {
      color: var(--color-text-secondary);
    }
    .input:focus-visible {
      outline: 2px solid var(--color-focus-ring);
      outline-offset: 2px;
    }
    .input:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    .helper {
      margin: 0;
      color: var(--color-text-secondary);
      font-size: 14px;
    }
  `,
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
