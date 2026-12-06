import { ChangeDetectionStrategy, Component, effect, inject, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';

import { Button } from '../../../shared/ui/button/button';
import { TextField } from '../../../shared/ui/text-field/text-field';
import { CreatePoemStore } from './create-poem.store';

@Component({
  selector: 'lyr-create-poem-page',
  imports: [ReactiveFormsModule, RouterLink, TranslocoDirective, Button, TextField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="create" *transloco="let t; prefix: 'poems'">
      <p class="eyebrow">{{ t('create.eyebrow') }}</p>
      <h1>{{ t('create.heading') }}</h1>
      <p class="lead">{{ t('create.lead') }}</p>

      <form class="form" [formGroup]="form" (ngSubmit)="submit()">
        <lyr-text-field
          formControlName="title"
          [label]="t('create.title.label')"
          [placeholder]="t('create.title.placeholder')"
          [helper]="t('create.title.helper')"
        />

        @if (store.failed()) {
          <p class="error" role="alert">{{ t('create.error') }}</p>
        }

        <div class="actions">
          <button lyrButton type="submit" [disabled]="store.saving()">
            {{ store.saving() ? t('create.saving') : t('create.submit') }}
          </button>
          <a lyrButton variant="ghost" routerLink="/">{{ t('create.cancel') }}</a>
        </div>
      </form>
    </section>
  `,
  styles: `
    .create {
      display: flex;
      flex-direction: column;
      gap: var(--space-24);
      max-width: 560px;
      margin: 0 auto;
      padding: var(--space-96) var(--space-4);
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
    .form {
      display: flex;
      flex-direction: column;
      gap: var(--space-24);
    }
    .error {
      margin: 0;
      color: var(--color-text-primary);
      font-size: 14px;
    }
    .actions {
      display: flex;
      flex-wrap: wrap; /* Spanish labels are longer */
      gap: var(--space-12);
    }
    @media (max-width: 640px) {
      .create {
        padding: var(--space-32) var(--space-16);
      }
      h1 {
        font-size: 28px;
      }
    }
  `,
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
    this.store.create(this.form.controls.title.value, (id) => {
      // The manuscript capture screen owns this URL; only the URL is shared between screens.
      void this.router.navigate(['/poems', id, 'manuscript']);
    });
  }
}
