import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/** Pill-shaped search input. Emits on every keystroke; the parent owns the value. */
@Component({
  selector: 'lyr-search-field',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label class="field">
      <svg class="icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2" />
        <path d="m20 20-3.5-3.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
      </svg>
      <span class="visually-hidden">{{ label() }}</span>
      <input
        type="search"
        [value]="value()"
        [placeholder]="placeholder()"
        (input)="valueChange.emit($any($event.target).value)"
      />
    </label>
  `,
  styles: `
    .field {
      display: flex;
      align-items: center;
      gap: var(--space-12);
      min-width: 0;
      padding: 0 var(--space-16);
      height: 48px;
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-full);
      background: var(--color-bg-surface);
      color: var(--color-text-secondary);
    }
    .field:focus-within {
      outline: 2px solid var(--color-focus-ring);
      outline-offset: 2px;
    }
    input {
      flex: 1;
      min-width: 0;
      border: 0;
      outline: 0;
      background: transparent;
      color: var(--color-text-primary);
      font: 400 16px/1.5 var(--font-ui);
    }
    input::placeholder {
      color: var(--color-text-secondary);
    }
    .visually-hidden {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  `,
})
export class SearchField {
  readonly value = input('');
  readonly label = input.required<string>();
  readonly placeholder = input('');
  readonly valueChange = output<string>();
}
