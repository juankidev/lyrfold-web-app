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
import { composeName } from '../../../../core/auth/user-display';
import { Button } from '../../../../shared/ui/button/button';
import { TextField } from '../../../../shared/ui/text-field/text-field';
import { AuthCard } from '../../ui/auth-card/auth-card';
import { StepProgress } from '../../ui/step-progress/step-progress';
import { safeReturnUrl } from '../auth-redirect';
import { authErrorKey, fieldErrorKey } from '../../../../core/auth/auth-errors';
import { notBlank } from '../../../../shared/utils/not-blank';

/** The auth service's password rules (`lyrfold-auth/src/auth.ts`). */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
/** Longest first or last name accepted. */
export const NAME_MAX_LENGTH = 80;

@Component({
  selector: 'lyr-sign-up-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    TranslocoDirective,
    Button,
    TextField,
    AuthCard,
    StepProgress,
  ],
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
  protected readonly nameMax = NAME_MAX_LENGTH;
  protected readonly target = computed(() => safeReturnUrl(this.returnUrl()));
  protected readonly otherPageParams = computed(() => {
    const returnUrl = this.target();
    return returnUrl ? { returnUrl } : {};
  });

  protected readonly form = new FormGroup({
    firstName: new FormControl('', {
      nonNullable: true,
      validators: [notBlank, Validators.maxLength(NAME_MAX_LENGTH)],
    }),
    lastName: new FormControl('', {
      nonNullable: true,
      validators: [notBlank, Validators.maxLength(NAME_MAX_LENGTH)],
    }),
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

  protected errorKey(field: 'firstName' | 'lastName' | 'email' | 'password'): string | null {
    return fieldErrorKey(field, this.form.controls[field], this.submitted());
  }

  protected async submit(): Promise<void> {
    if (this.pending()) return;
    this.submitted.set(true);
    if (this.form.invalid) return;

    this.pending.set(true);
    this.failure.set(null);
    const { email, password, ...names } = this.form.getRawValue();
    const firstName = names.firstName.trim();
    const lastName = names.lastName.trim();
    try {
      await this.auth.signUp({
        name: composeName(firstName, lastName),
        email,
        password,
        firstName,
        lastName,
      });
    } catch (error) {
      this.failure.set(authErrorKey(error));
      this.pending.set(false);
      return;
    }
    // Step 2. The return address waits in the query string for the last step.
    await this.router.navigate(['/welcome'], { queryParams: this.otherPageParams() });
    this.pending.set(false);
  }
}
