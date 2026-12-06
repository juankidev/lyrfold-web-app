import { ChangeDetectionStrategy, Component, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';

import { Button } from '../../../shared/ui/button/button';
import { FileDropZone } from '../../../shared/ui/file-drop-zone/file-drop-zone';
import { FilePicker } from '../../../shared/ui/file-picker/file-picker';
import { ACCEPTED_IMAGE_TYPES } from '../data/image-upload-rules';
import { FULL_CROP, PageCrop } from '../../../shared/ui/page-image/page-crop';
import { CropPanel } from '../ui/crop-panel';
import { PagePreview } from '../ui/page-preview';
import { PageStrip } from '../ui/page-strip';
import { ManuscriptCaptureStore } from './manuscript-capture.store';

@Component({
  selector: 'lyr-manuscript-capture-page',
  imports: [RouterLink, TranslocoDirective, Button, FilePicker, FileDropZone, PagePreview, PageStrip, CropPanel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="capture" *transloco="let t; prefix: 'poems'">
      @switch (store.status()) {
        @case ('loading') {
          <p class="state" role="status">{{ t('capture.loading') }}</p>
        }
        @case ('notFound') {
          <div class="state" role="alert">
            <p>{{ t('capture.notFound') }}</p>
            <a routerLink="/">{{ t('capture.backToLibrary') }}</a>
          </div>
        }
        @case ('failed') {
          <div class="state" role="alert">
            <p>{{ t('capture.failed') }}</p>
            <button lyrButton variant="secondary" type="button" (click)="store.load(id())">
              {{ t('library.retry') }}
            </button>
          </div>
        }
        @case ('ready') {
          @let hasPages = store.pages().length > 0;
          <div class="layout">
            <div class="main">
              <a class="back" routerLink="/">
                <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
                  <path d="M19 12H5m6-6-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
                <span>{{ store.poem()?.title || t('card.untitled') }}</span>
              </a>

              <div class="heading">
                <h1>{{ t('capture.heading') }}</h1>
                <p class="lead lead-wide">{{ t('capture.lead') }}</p>
                <p class="lead lead-narrow">{{ t('capture.leadNarrow') }}</p>
              </div>

              <lyr-page-preview [page]="store.active()" [crop]="cropping() === store.activeId() ? trial() : undefined">
                <p>{{ t('capture.emptyHint') }}</p>
              </lyr-page-preview>

              @if (store.active()) {
                <div class="tools">
                  <button lyrButton variant="secondary" type="button" (click)="store.rotate()">
                    {{ t('capture.rotate') }}
                  </button>
                  <button
                    lyrButton
                    variant="ghost"
                    type="button"
                    [lyrFilePicker]="accept"
                    (filesPicked)="store.retake($event[0])"
                  >
                    {{ t('capture.retake') }}
                  </button>
                  @if (store.pages().length > 1) {
                    <button lyrButton variant="ghost" type="button" [disabled]="!store.canMoveEarlier()" (click)="store.move(-1)">
                      {{ t('capture.moveEarlier') }}
                    </button>
                    <button lyrButton variant="ghost" type="button" [disabled]="!store.canMoveLater()" (click)="store.move(1)">
                      {{ t('capture.moveLater') }}
                    </button>
                  }
                  <button lyrButton variant="ghost" type="button" (click)="startCropping()">{{ t('capture.crop') }}</button>
                  <button lyrButton variant="ghost" type="button" (click)="askToDelete()">{{ t('capture.delete') }}</button>
                </div>
                @if (cropping() === store.activeId()) {
                  <lyr-crop-panel
                    [crop]="store.active()?.crop ?? null"
                    [rotation]="store.active()?.rotation ?? 0"
                    (changed)="trial.set($event ?? FULL_CROP)"
                    (applied)="applyCrop($event)"
                    (cancelled)="stopCropping()"
                  />
                }
                @if (confirmingFor() === store.activeId()) {
                  <div class="confirm" role="alertdialog" aria-labelledby="delete-question">
                    <p id="delete-question">{{ t('capture.deleteQuestion') }}</p>
                    <div class="confirm-actions">
                      <button lyrButton variant="secondary" type="button" (click)="confirmDelete()">{{ t('capture.deleteYes') }}</button>
                      <button lyrButton variant="ghost" type="button" (click)="confirmingFor.set(null)">{{ t('capture.deleteNo') }}</button>
                    </div>
                  </div>
                }
              }
            </div>

            <div class="side">
              <h2>{{ t('capture.pages') }}</h2>
              <lyr-page-strip
                [pages]="store.pages()"
                [activeId]="store.activeId()"
                (selected)="store.select($event)"
              />

              <lyr-file-drop-zone
                class="drop"
                [accept]="accept"
                [multiple]="true"
                [label]="hasPages ? t('capture.dropAnother') : t('capture.dropFirst')"
                [overLabel]="t('capture.dropOver')"
                (filesPicked)="store.addFiles($event)"
              />

              @if (store.uploading() > 0) {
                <p class="note" role="status">{{ t('capture.uploading') }}</p>
              }
              @if (store.error(); as problem) {
                <p class="note error" role="alert">{{ t('capture.errors.' + problem) }}</p>
              }

              <div class="actions">
                <button
                  lyrButton
                  class="transcribe"
                  [class.first]="hasPages"
                  type="button"
                  [disabled]="!store.canTranscribe()"
                  (click)="transcribe()"
                >
                  {{ t('capture.transcribe') }}
                </button>
                <button
                  lyrButton
                  class="phone"
                  [variant]="hasPages ? 'secondary' : 'primary'"
                  type="button"
                  [lyrFilePicker]="accept"
                  capture="environment"
                  (filesPicked)="store.addFiles($event)"
                >
                  {{ t('capture.takePhoto') }}
                </button>
                <button
                  lyrButton
                  class="phone"
                  variant="secondary"
                  type="button"
                  [lyrFilePicker]="accept"
                  [multiple]="true"
                  (filesPicked)="store.addFiles($event)"
                >
                  {{ t('capture.gallery') }}
                </button>
              </div>
            </div>
          </div>
        }
      }
    </div>
  `,
  styles: `
    .capture {
      max-width: 1440px; /* matches the 1440 design frame; centered on wider screens */
      margin: 0 auto;
      padding: var(--space-32) var(--space-48) var(--space-48);
    }
    .layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 360px;
      gap: var(--space-48);
    }
    .main,
    .side {
      display: flex;
      flex-direction: column;
      gap: var(--space-24);
      min-width: 0;
    }
    .back {
      display: inline-flex;
      align-items: center;
      gap: var(--space-8);
      align-self: flex-start;
      color: var(--color-text-accent);
      font: 400 14px/1.5 var(--font-ui);
      text-decoration: none;
    }
    .heading {
      display: flex;
      flex-direction: column;
      gap: var(--space-8);
    }
    h1 {
      font-size: 28px;
      line-height: 1.3;
    }
    h2 {
      font-size: 22px;
      line-height: 1.4;
    }
    .lead {
      margin: 0;
      color: var(--color-text-secondary);
      font-size: 16px;
    }
    .lead-narrow {
      display: none;
    }
    .tools {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-12);
    }
    .confirm {
      display: flex;
      flex-direction: column;
      gap: var(--space-12);
      padding: var(--space-16);
      border: 1px solid var(--color-border-strong);
      border-radius: var(--radius-lg);
      background: var(--color-bg-surface);
    }
    .confirm p {
      margin: 0;
      font-size: 14px;
    }
    .confirm-actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-12);
    }
    .note {
      margin: 0;
      color: var(--color-text-secondary);
      font-size: 14px;
    }
    .error {
      color: var(--color-text-primary);
    }
    .actions {
      display: flex;
      flex-direction: column;
      gap: var(--space-12);
      margin-top: auto; /* the main action sits at the bottom of the column, as in the design */
    }
    .actions button {
      width: 100%;
    }
    .phone {
      display: none;
    }
    .state {
      margin: 0;
      padding: var(--space-48) 0;
      color: var(--color-text-secondary);
    }
    @media (max-width: 640px) {
      .capture {
        padding: var(--space-16);
      }
      .layout {
        grid-template-columns: minmax(0, 1fr);
        gap: var(--space-16);
      }
      .main,
      .side {
        gap: var(--space-16);
      }
      h1 {
        margin: 0;
      }
      h2,
      .drop,
      .lead-wide {
        display: none;
      }
      .lead-narrow {
        display: block;
        font-size: 14px;
      }
      .phone {
        display: inline-flex;
      }
      .transcribe {
        order: 1; /* nothing to transcribe yet: the photo buttons come first */
      }
      .transcribe.first {
        order: -1; /* with photos in, the way forward comes first */
      }
    }
  `,
})
export class ManuscriptCapturePage {
  protected readonly store = inject(ManuscriptCaptureStore);
  private readonly router = inject(Router);

  protected readonly accept = ACCEPTED_IMAGE_TYPES.join(',');

  /** Poem id, bound from the route (`poems/:id/manuscript`). */
  readonly id = input.required<string>();

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => this.store.load(id));
    });
  }

  /** The page the user is being asked about before it is deleted. */
  protected readonly confirmingFor = signal<string | null>(null);

  /** The page whose crop is being edited, and the crop being tried out on it. */
  protected readonly cropping = signal<string | null>(null);
  protected readonly trial = signal<PageCrop | undefined>(undefined);
  protected readonly FULL_CROP = FULL_CROP;

  protected startCropping(): void {
    this.trial.set(undefined);
    this.cropping.set(this.store.activeId());
  }

  protected applyCrop(crop: PageCrop | null): void {
    this.store.crop(crop);
    this.stopCropping();
  }

  protected stopCropping(): void {
    this.cropping.set(null);
    this.trial.set(undefined);
  }

  protected askToDelete(): void {
    this.confirmingFor.set(this.store.activeId());
  }

  protected confirmDelete(): void {
    this.confirmingFor.set(null);
    this.store.remove();
  }

  protected transcribe(): void {
    // The processing screen owns this URL; only the URL is shared between screens.
    void this.router.navigate(['/poems', this.id(), 'processing']);
  }
}
