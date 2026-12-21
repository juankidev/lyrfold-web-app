import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  untracked,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';

import { Button } from '../../../../shared/ui/button/button';
import { FILE_DOWNLOADER } from '../../../../shared/utils/download';
import { ExportFormat } from '../../data/transcription.model';
import { ExportStore } from './export.store';

@Component({
  selector: 'lyr-export-page',
  imports: [RouterLink, ReactiveFormsModule, TranslocoDirective, Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './export.page.html',
  styleUrl: './export.page.scss',
})
export class ExportPage {
  protected readonly store = inject(ExportStore);
  private readonly transloco = inject(TranslocoService);
  private readonly downloadFile = inject(FILE_DOWNLOADER);

  protected readonly formats: readonly ExportFormat[] = ['docx', 'pdf'];

  protected readonly form = new FormGroup({
    format: new FormControl<ExportFormat>('docx', { nonNullable: true }),
    includePages: new FormControl(true, { nonNullable: true }),
  });

  /** Poem id, bound from the route (`poems/:id/export`). */
  readonly id = input.required<string>();

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => this.store.load(id));
    });

    // The choices can not change while the document is being prepared.
    effect(() => {
      if (this.store.phase() === 'exporting') this.form.disable({ emitEvent: false });
      else this.form.enable({ emitEvent: false });
    });
  }

  protected submit(): void {
    const { format, includePages } = this.form.getRawValue();
    this.store.download(
      {
        format,
        includeOriginalPages: this.store.hasPages() && includePages,
        language: this.transloco.getActiveLang(),
      },
      (file) => {
        if (file.downloadUrl) this.downloadFile(file.downloadUrl, file.filename);
      },
    );
  }
}
