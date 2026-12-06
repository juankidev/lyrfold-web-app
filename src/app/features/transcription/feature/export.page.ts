import { ChangeDetectionStrategy, Component, effect, inject, input, untracked } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';

import { Button } from '../../../shared/ui/button/button';
import { FILE_DOWNLOADER } from '../../../shared/utils/download';
import { ExportFormat } from '../data/transcription.model';
import { ExportStore } from './export.store';

@Component({
  selector: 'lyr-export-page',
  imports: [RouterLink, ReactiveFormsModule, TranslocoDirective, Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="export" *transloco="let t; prefix: 'transcription'">
      @switch (store.phase()) {
        @case ('loading') {
          <p class="state" role="status">{{ t('export.loading') }}</p>
        }
        @case ('notFound') {
          <div class="state" role="alert">
            <p>{{ t('review.notFound') }}</p>
            <a routerLink="/">{{ t('review.back') }}</a>
          </div>
        }
        @case ('failed') {
          <div class="state" role="alert">
            <p>{{ t('export.loadFailed') }}</p>
            <button lyrButton variant="secondary" type="button" (click)="store.load(id())">{{ t('review.retry') }}</button>
          </div>
        }
        @default {
          <form class="form" [formGroup]="form" (ngSubmit)="submit()">
            <p class="eyebrow">{{ t('export.eyebrow') }}</p>
            <h1>{{ t('export.heading') }}</h1>
            <p class="lead">{{ t('export.lead', { title: store.poem()?.title }) }}</p>

            <fieldset class="formats">
              <legend class="visually-hidden">{{ t('export.formatLabel') }}</legend>
              @for (format of formats; track format) {
                <label class="format">
                  <input class="native" type="radio" formControlName="format" [value]="format" />
                  <span class="radio" aria-hidden="true"></span>
                  <span class="text">
                    <span class="name">{{ t('export.formats.' + format + '.name') }}</span>
                    <span class="description">{{ t('export.formats.' + format + '.description') }}</span>
                  </span>
                </label>
              }
            </fieldset>

            <label class="check">
              <input class="native" type="checkbox" formControlName="includePages" />
              <span class="box" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="24" height="24">
                  <path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </span>
              <span>{{ t('export.includePages') }}</span>
            </label>

            @if (store.phase() === 'exportFailed') {
              <p class="problem" role="alert">{{ t('export.failedReasons.' + store.failureReason()) }}</p>
            }

            <div class="actions">
              <button lyrButton type="submit" [disabled]="store.phase() === 'exporting'">
                @if (store.phase() === 'exporting') {
                  {{ t('export.preparing') }}
                } @else {
                  {{ t('export.download', { format: '.' + form.controls.format.value }) }}
                }
              </button>
              <a lyrButton variant="ghost" [routerLink]="['/poems', id(), 'editor']">{{ t('export.cancel') }}</a>
            </div>
            <p class="visually-hidden" role="status">
              @if (store.phase() === 'exporting') {
                {{ t('export.preparing') }}
              }
            </p>
          </form>
        }
      }
    </section>
  `,
  styles: `
    .export {
      max-width: 640px;
      margin: 0 auto;
      padding: var(--space-96) var(--space-4);
    }
    .state {
      margin: 0;
      padding: var(--space-48) 0;
      color: var(--color-text-secondary);
    }
    .form {
      display: flex;
      flex-direction: column;
      gap: var(--space-24);
    }
    .eyebrow {
      margin: 0;
      color: var(--color-text-accent);
      font: 500 12px/1.3 var(--font-ui);
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }
    h1 {
      font-size: 40px;
      line-height: 1.2;
    }
    .lead {
      margin: 0;
      color: var(--color-text-secondary);
      font-size: 16px;
    }
    .formats {
      display: flex;
      flex-direction: column;
      gap: var(--space-12);
      margin: 0;
      padding: 0;
      border: 0;
    }
    .format {
      position: relative;
      display: flex;
      align-items: center;
      gap: var(--space-16);
      padding: var(--space-16) var(--space-24);
      border: 1px solid var(--color-border-subtle);
      border-radius: var(--radius-lg);
      background: var(--color-bg-surface);
      cursor: pointer;
    }
    .format:has(.native:checked) {
      border-color: var(--color-accent-default);
      background: var(--color-bg-accent-subtle);
    }
    .format:has(.native:focus-visible),
    .check:has(.native:focus-visible) {
      outline: 2px solid var(--color-accent-default);
      outline-offset: 2px;
    }
    .native {
      position: absolute;
      opacity: 0;
      pointer-events: none;
    }
    .radio {
      flex: none;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 22px;
      height: 22px;
      box-sizing: border-box;
      border: 2px solid var(--color-border-strong);
      border-radius: 50%;
    }
    .native:checked + .radio {
      border-color: var(--color-accent-default);
    }
    .native:checked + .radio::after {
      content: '';
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: var(--color-accent-default);
    }
    .text {
      display: flex;
      flex-direction: column;
      gap: var(--space-4);
    }
    .name {
      font: 500 14px/1.4 var(--font-ui);
      color: var(--color-text-primary);
    }
    .description {
      color: var(--color-text-secondary);
      font: 400 14px/1.4 var(--font-ui);
    }
    .check {
      position: relative;
      display: flex;
      align-items: center;
      gap: var(--space-12);
      align-self: flex-start;
      font-size: 16px;
      cursor: pointer;
    }
    .box {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 24px;
      height: 24px;
      box-sizing: border-box;
      border: 2px solid var(--color-border-strong);
      border-radius: var(--radius-sm);
      color: transparent;
    }
    .native:checked + .box {
      border-color: var(--color-accent-default);
      background: var(--color-accent-default);
      color: var(--color-text-on-accent);
    }
    .problem {
      margin: 0;
      color: var(--color-text-primary);
      font-size: 14px;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-12);
    }
    .visually-hidden {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
    @media (max-width: 640px) {
      .export {
        padding: var(--space-32) var(--space-16);
      }
      h1 {
        font-size: 28px;
      }
      .format {
        padding: var(--space-16);
      }
    }
  `,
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
      { format, includeOriginalPages: includePages, language: this.transloco.getActiveLang() },
      (file) => {
        if (file.downloadUrl) this.downloadFile(file.downloadUrl, file.filename);
      },
    );
  }
}
