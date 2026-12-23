import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';

import { AuthService } from '../../../../core/auth/auth.service';
import { composeName, initialsOf } from '../../../../core/auth/user-display';
import { Avatar } from '../../../../shared/ui/avatar/avatar';
import { Button } from '../../../../shared/ui/button/button';
import { FilePicker } from '../../../../shared/ui/file-picker/file-picker';
import { TextField } from '../../../../shared/ui/text-field/text-field';
import { AuthCard } from '../../ui/auth-card/auth-card';
import { StepProgress } from '../../ui/step-progress/step-progress';
import { safeReturnUrl } from '../auth-redirect';
import { AVATAR_TYPES } from '../../../../shared/utils/avatar-rules';
import { WelcomeStore } from './welcome.store';

/** Step 2 of sign-up: a photo and how the person signs their poems. Both can wait. */
@Component({
  selector: 'lyr-welcome-page',
  imports: [
    ReactiveFormsModule,
    TranslocoDirective,
    Avatar,
    Button,
    FilePicker,
    TextField,
    AuthCard,
    StepProgress,
  ],
  providers: [WelcomeStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './welcome.page.html',
  styleUrl: './welcome.page.scss',
})
export class WelcomePage {
  protected readonly store = inject(WelcomeStore);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** `?returnUrl=` carried over from step 1 (bound by `withComponentInputBinding`). */
  readonly returnUrl = input<string>();

  protected readonly accept = AVATAR_TYPES.join(',');
  protected readonly target = computed(() => safeReturnUrl(this.returnUrl()));
  protected readonly initials = computed(() => {
    const user = this.auth.user();
    return user ? initialsOf(user) : '';
  });

  protected readonly form = new FormGroup({
    signature: new FormControl(this.suggestedSignature(), { nonNullable: true }),
  });

  protected async finish(): Promise<void> {
    if (!(await this.store.finish(this.form.controls.signature.value))) return;
    await this.leave();
  }

  protected async skip(): Promise<void> {
    if (this.store.pending()) return;
    await this.leave();
  }

  private leave(): Promise<boolean> {
    return this.router.navigateByUrl(this.target() ?? '/');
  }

  /** What the person signed up as, so most people only press Finish. */
  private suggestedSignature(): string {
    const user = this.auth.user();
    if (!user) return '';
    return user.signature ?? (composeName(user.firstName ?? '', user.lastName ?? '') || user.name);
  }
}
