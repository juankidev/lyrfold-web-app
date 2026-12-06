import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

export interface LanguageOption {
  readonly code: string;
  /** Shown in the language's own name ("Español"), never translated. */
  readonly label: string;
  /** Compact form for narrow screens ("ES"). */
  readonly short: string;
}

@Component({
  selector: 'lyr-language-switcher',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="switcher" role="group" [attr.aria-label]="label()">
      @for (option of options(); track option.code) {
        <button
          type="button"
          class="option"
          [lang]="option.code"
          [attr.aria-pressed]="option.code === active()"
          (click)="changed.emit(option.code)"
        >
          <span class="full">{{ option.label }}</span>
          <span class="short" aria-hidden="true">{{ option.short }}</span>
        </button>
      }
    </div>
  `,
  styles: `
    .switcher {
      display: inline-flex;
      padding: var(--space-4);
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-full);
      background: var(--color-bg-surface);
    }
    .option {
      padding: var(--space-4) var(--space-12);
      border: 0;
      border-radius: var(--radius-full);
      background: transparent;
      color: var(--color-text-primary);
      font: 500 14px/1.5 var(--font-ui);
      cursor: pointer;
    }
    .option[aria-pressed='true'] {
      background: var(--color-accent-default);
      color: var(--color-text-on-accent);
    }
    .short {
      display: none;
    }
    /* Narrow screens: show the short code, keep the full name for assistive tech. */
    @media (max-width: 640px) {
      .option {
        padding: var(--space-4) var(--space-8);
      }
      .short {
        display: inline;
      }
      .full {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }
    }
  `,
})
export class LanguageSwitcher {
  readonly options = input.required<readonly LanguageOption[]>();
  readonly active = input.required<string>();
  /** Accessible name of the group, already translated by the parent. */
  readonly label = input.required<string>();
  readonly changed = output<string>();
}
