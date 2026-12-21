import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';

import { AuthService } from '../../../../core/auth/auth.service';
import { Button } from '../../../../shared/ui/button/button';
import { TextField } from '../../../../shared/ui/text-field/text-field';
import { AuthCard } from '../../ui/auth-card/auth-card';
import { safeReturnUrl } from '../auth-redirect';
import { authErrorKey, fieldErrorKey } from '../auth-errors';

/** The auth service's password rules (`lyrfold-auth/src/auth.ts`). */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

@Component({
  selector: 'lyr-sign-up-page',
  imports: [ReactiveFormsModule, RouterLink, TranslocoDirective, Button, TextField, AuthCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './sign-up.page.html',
  styleUrl: './sign-up.page.scss',
})
export class SignUpPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly firstField = viewChild(TextField);

  /** `?returnUrl=` from the guard or the interceptor (bound by `withComponentInputBinding`). */
  readonly returnUrl = input<string>();

  protected readonly passwordMin = PASSWORD_MIN_LENGTH;
  protected readonly target = computed(() => safeReturnUrl(this.returnUrl()));
  protected readonly otherPageParams = computed(() => {
    const returnUrl = this.target();
    return returnUrl ? { returnUrl } : {};
  });

  protected readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.minLength(PASSWORD_MIN_LENGTH),
        Validators.maxLength(PASSWORD_MAX_LENGTH),
      ],
    }),
  });

  protected readonly submitted = signal(false);
  protected readonly pending = signal(false);
  protected readonly failure = signal<string | null>(null);

  constructor() {
    // The field renders once the translations are loaded, so react to it appearing.
    effect(() => this.firstField()?.focus());
  }

  protected errorKey(field: 'name' | 'email' | 'password'): string | null {
    return fieldErrorKey(field, this.form.controls[field], this.submitted());
  }

  protected async submit(): Promise<void> {
    if (this.pending()) return;
    this.submitted.set(true);
    if (this.form.invalid) return;

    this.pending.set(true);
    this.failure.set(null);
    const { name, email, password } = this.form.getRawValue();
    try {
      await this.auth.signUp(name.trim(), email, password);
    } catch (error) {
      this.failure.set(authErrorKey(error));
      this.pending.set(false);
      return;
    }
    await this.router.navigateByUrl(this.target() ?? '/');
    this.pending.set(false);
  }
}
