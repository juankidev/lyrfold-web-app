import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { AuthService } from '../../../../core/auth/auth.service';
import { ProfileApi } from '../../../../core/auth/profile-api';
import { apiErrorCode } from '../../../../shared/utils/api-error';
import { authErrorKey } from '../../../../core/auth/auth-errors';
import {
  AvatarProblem,
  avatarProblemFromCode,
  checkAvatar,
} from '../../../../shared/utils/avatar-rules';

/**
 * State of step 2 of sign-up: the photo the person picked (kept in memory until they finish)
 * and the save. Provided by the page, so it lives and dies with it.
 */
@Injectable()
export class WelcomeStore {
  private readonly auth = inject(AuthService);
  private readonly profile = inject(ProfileApi);

  /** The chosen photo, not uploaded yet. */
  readonly photo = signal<File | null>(null);
  /** An object URL of `photo`, to show it before it is uploaded. Revoked when it is replaced. */
  readonly previewUrl = signal<string | null>(null);
  /** Why the last picked file was not accepted. */
  readonly photoProblem = signal<AvatarProblem | null>(null);
  readonly pending = signal(false);
  /** Translation key (in the `auth` scope) of why saving failed. */
  readonly failure = signal<string | null>(null);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.revokePreview());
  }

  /** Takes the first of the picked files, if it is a usable image. A rejected file changes nothing else. */
  choosePhoto(files: readonly File[]): void {
    const file = files[0];
    if (!file) return;
    const problem = checkAvatar(file);
    this.photoProblem.set(problem);
    if (problem) return;
    this.revokePreview();
    this.photo.set(file);
    this.previewUrl.set(URL.createObjectURL(file));
    this.failure.set(null);
  }

  removePhoto(): void {
    this.revokePreview();
    this.photo.set(null);
    this.photoProblem.set(null);
    this.failure.set(null);
  }

  /**
   * Saves how the person signs their poems, then uploads the photo if there is one. Resolves true
   * when everything asked for was saved; on false, `failure` says why and nothing is lost: they
   * can try again or skip.
   */
  async finish(signature: string): Promise<boolean> {
    if (this.pending()) return false;
    this.pending.set(true);
    this.failure.set(null);
    try {
      const signed = signature.trim();
      if (signed) await this.auth.updateProfile({ signature: signed });
    } catch (error) {
      return this.fail(authErrorKey(error));
    }
    const photo = this.photo();
    if (photo && this.auth.enabled) {
      try {
        this.auth.setAvatarUrl(await firstValueFrom(this.profile.uploadAvatar(photo)));
      } catch (error) {
        return this.fail(`errors.photo.${avatarProblemFromCode(apiErrorCode(error))}`);
      }
    }
    this.pending.set(false);
    return true;
  }

  private fail(key: string): false {
    this.failure.set(key);
    this.pending.set(false);
    return false;
  }

  private revokePreview(): void {
    const url = this.previewUrl();
    if (url) URL.revokeObjectURL(url);
    this.previewUrl.set(null);
  }
}
