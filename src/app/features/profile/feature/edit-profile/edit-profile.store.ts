import { computed, inject, Injectable, signal } from '@angular/core';

import { authErrorKey } from '../../../../core/auth/auth-errors';
import { AuthService } from '../../../../core/auth/auth.service';
import { composeName, initialsOf } from '../../../../core/auth/user-display';
import { apiErrorCode } from '../../../../shared/utils/api-error';
import { avatarProblemFromCode, checkAvatar } from '../../../../shared/utils/avatar-rules';
import { isValidFullName, ProfileValues, profileValuesOf } from './profile-rules';

/**
 * State of the edit-profile page: saving the names and the signature, and changing or removing
 * the photo. Provided by the route, so it lives and dies with it. Keys are in the `profile` scope.
 */
@Injectable()
export class EditProfileStore {
  private readonly auth = inject(AuthService);

  /** Someone is signed in. With demo data nobody is, and there is no profile to edit. */
  readonly available = computed(() => this.auth.enabled && this.auth.user() !== null);
  readonly initial = computed<ProfileValues>(() => {
    const user = this.auth.user();
    return user ? profileValuesOf(user) : { firstName: '', lastName: '', signature: '' };
  });
  readonly initials = computed(() => {
    const user = this.auth.user();
    return user ? initialsOf(user) : '';
  });
  readonly avatarUrl = this.auth.avatarUrl;

  readonly saving = signal(false);
  /** The last save went through (until the person edits again). */
  readonly saved = signal(false);
  /** Translation key of why the last save failed. */
  readonly failure = signal<string | null>(null);

  readonly photoBusy = signal(false);
  /** Translation key of why the last photo change failed. */
  readonly photoError = signal<string | null>(null);
  /** Translation key of the last photo change that worked. */
  readonly photoNotice = signal<string | null>(null);

  /** Saves the names and the signature. True when the auth service accepted them. */
  async save(values: ProfileValues): Promise<boolean> {
    if (this.saving()) return false;
    this.saved.set(false);
    this.failure.set(null);
    const firstName = values.firstName.trim();
    const lastName = values.lastName.trim();
    const name = composeName(firstName, lastName);
    // The form's limits already guarantee this; it keeps a bad name from ever reaching the server.
    if (!isValidFullName(name)) {
      this.failure.set('errors.invalidName');
      return false;
    }
    this.saving.set(true);
    try {
      await this.auth.updateProfile({
        name,
        firstName,
        lastName,
        signature: values.signature.trim(),
      });
    } catch (error) {
      this.failure.set(authErrorKey(error));
      return false;
    } finally {
      this.saving.set(false);
    }
    this.saved.set(true);
    return true;
  }

  /** Forgets the last result, so a confirmation does not outlive the edit that follows it. */
  clearStatus(): void {
    this.saved.set(false);
    this.failure.set(null);
  }

  /** Uploads the first of the picked files as the new photo, if it is a usable image. */
  async choosePhoto(files: readonly File[]): Promise<void> {
    const file = files[0];
    if (!file || this.photoBusy()) return;
    this.photoNotice.set(null);
    const problem = checkAvatar(file);
    this.photoError.set(problem ? `errors.photo.${problem}` : null);
    if (problem) return;
    this.photoBusy.set(true);
    try {
      await this.auth.uploadAvatar(file);
      this.photoNotice.set('photo.updated');
    } catch (error) {
      this.photoError.set(`errors.photo.${avatarProblemFromCode(apiErrorCode(error))}`);
    } finally {
      this.photoBusy.set(false);
    }
  }

  async removePhoto(): Promise<void> {
    if (this.photoBusy()) return;
    this.photoNotice.set(null);
    this.photoError.set(null);
    this.photoBusy.set(true);
    try {
      await this.auth.removeAvatar();
      this.photoNotice.set('photo.removed');
    } catch {
      this.photoError.set('errors.photo.removeFailed');
    } finally {
      this.photoBusy.set(false);
    }
  }
}
