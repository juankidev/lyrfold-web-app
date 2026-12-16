import { ChangeDetectionStrategy, Component, effect, inject, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';

import { Button } from '../../../../shared/ui/button/button';
import { TextField } from '../../../../shared/ui/text-field/text-field';
import { CreatePoemStore } from './create-poem.store';

@Component({
  selector: 'lyr-create-poem-page',
  imports: [ReactiveFormsModule, RouterLink, TranslocoDirective, Button, TextField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './create-poem.page.html',
  styleUrl: './create-poem.page.scss',
})
export class CreatePoemPage {
  protected readonly store = inject(CreatePoemStore);
  private readonly router = inject(Router);
  private readonly titleField = viewChild(TextField);

  protected readonly form = new FormGroup({
    title: new FormControl('', { nonNullable: true }),
  });

  constructor() {
    // One field on the page: put the cursor there. The field renders once the translations
    // are loaded, so react to it appearing instead of focusing right after the first render.
    effect(() => this.titleField()?.focus());
  }

  protected submit(): void {
    this.store.create(
      this.form.controls.title.value,
      (id) => {
        // The manuscript capture screen owns this URL; only the URL is shared between screens.
        void this.router.navigate(['/poems', id, 'manuscript']);
      },
      'photo',
    );
  }

  /** The second way to start: type the poem instead of photographing it. */
  protected write(): void {
    this.store.create(
      this.form.controls.title.value,
      (id) => {
        // The editor screen owns this URL; it creates the poem's first (empty) version.
        void this.router.navigate(['/poems', id, 'editor']);
      },
      'write',
    );
  }
}
