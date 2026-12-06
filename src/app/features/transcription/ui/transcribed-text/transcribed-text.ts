import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TranslocoDirective } from '@jsverse/transloco';

import { Stanza } from '../../data/transcription.model';

/** The transcription as a poem. Uncertain words are buttons; everything else is plain text. */
@Component({
  selector: 'lyr-transcribed-text',
  imports: [TranslocoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './transcribed-text.html',
  styleUrl: './transcribed-text.scss',
})
export class TranscribedText {
  readonly stanzas = input.required<readonly Stanza[]>();
  readonly selected = input<number | null>(null);
  /** Index of the uncertain word the user clicked. */
  readonly picked = output<number>();
}
