import { ChangeDetectionStrategy, Component, input, linkedSignal } from '@angular/core';

/**
 * A round picture of a person: their photo, or their initials when there is no photo or it
 * does not load. Decorative: the person's name is always written somewhere next to it, so the
 * image has an empty `alt`.
 *
 * Colors can be changed with `--lyr-avatar-bg`, `--lyr-avatar-color` and `--lyr-avatar-font`.
 */
@Component({
  selector: 'lyr-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './avatar.html',
  styleUrl: './avatar.scss',
})
export class Avatar {
  readonly src = input<string | null>(null);
  readonly initials = input('');
  /** Width and height in px. */
  readonly size = input(32);

  /** The photo failed to load. A new `src` gets another chance. */
  protected readonly failed = linkedSignal<string | null, boolean>({
    source: this.src,
    computation: () => false,
  });
}
