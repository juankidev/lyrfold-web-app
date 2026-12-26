import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';

import { fieldErrorKey } from '../../../../core/auth/auth-errors';
import { Button } from '../../../../shared/ui/button/button';
import { TextField } from '../../../../shared/ui/text-field/text-field';
import { AVATAR_TYPES } from '../../../../shared/utils/avatar-rules';
import { notBlank } from '../../../../shared/utils/not-blank';
import { ProfilePhoto } from '../../ui/profile-photo/profile-photo';
import { EditProfileStore } from './edit-profile.store';
import { FIRST_NAME_MAX, LAST_NAME_MAX, maxTrimmedLength, SIGNATURE_MAX } from './profile-rules';

type Field = 'firstName' | 'lastName' | 'signature';

/** Change the names, the signature and the photo of the signed-in person. */
@Component({
  selector: 'lyr-edit-profile-page',
  imports: [ReactiveFormsModule, RouterLink, TranslocoDirective, Button, TextField, ProfilePhoto],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './edit-profile.page.html',
  styleUrl: './edit-profile.page.scss',
})
export class EditProfilePage {
  protected readonly store = inject(EditProfileStore);

  protected readonly accept = AVATAR_TYPES.join(',');
  protected readonly limits: Record<Field, number> = {
    firstName: FIRST_NAME_MAX,
    lastName: LAST_NAME_MAX,
    signature: SIGNATURE_MAX,
  };

  protected readonly form = new FormGroup({
    firstName: new FormControl('', {
      nonNullable: true,
      validators: [notBlank, maxTrimmedLength(FIRST_NAME_MAX)],
    }),
    lastName: new FormControl('', {
      nonNullable: true,
      validators: [notBlank, maxTrimmedLength(LAST_NAME_MAX)],
    }),
    signature: new FormControl('', {
      nonNullable: true,
      validators: [maxTrimmedLength(SIGNATURE_MAX)],
    }),
  });

  protected readonly submitted = signal(false);

  constructor() {
    this.form.setValue(this.store.initial());
    // A confirmation or an error describes the last save, not what is on screen after an edit.
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.store.clearStatus());
  }

  protected errorKey(field: Field): string | null {
    return fieldErrorKey(field, this.form.controls[field], this.submitted());
  }

  protected async submit(): Promise<void> {
    this.submitted.set(true);
    if (this.form.invalid) return;
    if (await this.store.save(this.form.getRawValue())) {
      // Show what was saved: the trimmed values, without counting as an edit.
      this.form.setValue(
        {
          firstName: this.form.controls.firstName.value.trim(),
          lastName: this.form.controls.lastName.value.trim(),
          signature: this.form.controls.signature.value.trim(),
        },
        { emitEvent: false },
      );
      this.form.markAsPristine();
    }
  }
}
