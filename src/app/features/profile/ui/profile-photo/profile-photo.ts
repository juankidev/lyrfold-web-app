import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import { Avatar } from '../../../../shared/ui/avatar/avatar';
import { Button } from '../../../../shared/ui/button/button';
import { FilePicker } from '../../../../shared/ui/file-picker/file-picker';

/**
 * The person's photo with the actions to change or remove it. Dumb: the parent translates the
 * labels and messages and does the work.
 */
@Component({
  selector: 'lyr-profile-photo',
  imports: [Avatar, Button, FilePicker],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './profile-photo.html',
  styleUrl: './profile-photo.scss',
})
export class ProfilePhoto {
  readonly src = input<string | null>(null);
  readonly initials = input('');
  /** MIME types the file chooser offers. */
  readonly accept = input('');
  readonly changeLabel = input.required<string>();
  readonly removeLabel = input.required<string>();
  /** A change is in progress: the actions wait. */
  readonly busy = input(false);
  /** Already-translated problem with the last change. */
  readonly error = input('');
  /** Already-translated confirmation of the last change. */
  readonly notice = input('');

  readonly picked = output<File[]>();
  readonly removed = output<void>();

  protected readonly hasPhoto = computed(() => this.src() !== null);
}
