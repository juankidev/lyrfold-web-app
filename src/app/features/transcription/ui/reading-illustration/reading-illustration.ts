import { ChangeDetectionStrategy, Component } from '@angular/core';

/** A manuscript page with a soft band sweeping over it, while it is being read. Decorative only. */
@Component({
  selector: 'lyr-reading-illustration',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  templateUrl: './reading-illustration.html',
  styleUrl: './reading-illustration.scss',
})
export class ReadingIllustration {
  /** Width of each line of ink, as a percentage of the page. */
  protected readonly inks = [78, 62, 70, 45, 0, 74, 58, 66, 40, 72];
}
