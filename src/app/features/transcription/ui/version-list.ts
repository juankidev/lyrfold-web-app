import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';

import { formatDayAndTime } from '../../../shared/utils/format-date';
import { Transcription } from '../data/transcription.model';

/** How the poem's text evolved: one row per version, the one being edited highlighted. */
@Component({
  selector: 'lyr-version-list',
  imports: [TranslocoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol class="versions" *transloco="let t; prefix: 'transcription'">
      @for (version of versions(); track version.id) {
        <li class="version" [attr.aria-current]="version.id === currentId() ? 'true' : null">
          <span class="label">
            {{ t('editor.version', { number: version.versionNumber, source: t('editor.sources.' + version.source) }) }}
          </span>
          <time class="date" [attr.datetime]="version.createdAt">{{ dayAndTime(version.createdAt) }}</time>
        </li>
      }
    </ol>
  `,
  styles: `
    .versions {
      display: flex;
      flex-direction: column;
      gap: var(--space-8);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .version {
      display: flex;
      flex-direction: column;
      gap: var(--space-4);
      padding: var(--space-12);
      border-radius: var(--radius-md);
      color: var(--color-text-primary);
    }
    .version[aria-current='true'] {
      background: var(--color-bg-accent-subtle);
      color: var(--color-text-accent);
    }
    .label {
      font: 500 14px/1.4 var(--font-ui);
    }
    .date {
      color: var(--color-text-secondary);
      font: 400 12px/1.4 var(--font-ui);
    }
  `,
})
export class VersionList {
  private readonly transloco = inject(TranslocoService);

  /** Newest first, as the list is shown. */
  readonly versions = input.required<readonly Transcription[]>();
  readonly currentId = input<string | null>(null);

  private readonly lang = toSignal(this.transloco.langChanges$, { initialValue: this.transloco.getActiveLang() });

  protected dayAndTime(iso: string): string {
    return formatDayAndTime(new Date(iso), this.lang());
  }
}
