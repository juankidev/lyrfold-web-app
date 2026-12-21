import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';

import { Button } from '../../../../shared/ui/button/button';
import { FileDropZone } from '../../../../shared/ui/file-drop-zone/file-drop-zone';
import { FilePicker } from '../../../../shared/ui/file-picker/file-picker';
import { ACCEPTED_IMAGE_TYPES } from '../../data/image-upload-rules/image-upload-rules';
import { FULL_CROP, PageCrop } from '../../../../shared/ui/page-image/page-crop';
import { CropPanel } from '../../ui/crop-panel/crop-panel';
import { PagePreview } from '../../ui/page-preview/page-preview';
import { PageStrip } from '../../ui/page-strip/page-strip';
import { ManuscriptCaptureStore } from './manuscript-capture.store';

@Component({
  selector: 'lyr-manuscript-capture-page',
  imports: [
    RouterLink,
    TranslocoDirective,
    Button,
    FilePicker,
    FileDropZone,
    PagePreview,
    PageStrip,
    CropPanel,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './manuscript-capture.page.html',
  styleUrl: './manuscript-capture.page.scss',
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
