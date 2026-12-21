import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';

import { formatDayAndTime } from '../../../../shared/utils/format-date';
import { Transcription } from '../../data/transcription.model';

/** How the poem's text evolved: one row per version, the one being edited highlighted. */
@Component({
  selector: 'lyr-version-list',
  imports: [TranslocoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './version-list.html',
  styleUrl: './version-list.scss',
})
export class VersionList {
  private readonly transloco = inject(TranslocoService);

  /** Newest first, as the list is shown. */
  readonly versions = input.required<readonly Transcription[]>();
  readonly currentId = input<string | null>(null);

  private readonly lang = toSignal(this.transloco.langChanges$, {
    initialValue: this.transloco.getActiveLang(),
  });

  protected dayAndTime(iso: string): string {
    return formatDayAndTime(new Date(iso), this.lang());
  }
}
