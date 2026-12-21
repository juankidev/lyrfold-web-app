import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoDirective } from '@jsverse/transloco';

import { Button } from '../../../../shared/ui/button/button';

/** Shown when the user has no poems at all. The only action is to start the first one. */
@Component({
  selector: 'lyr-empty-library',
  imports: [TranslocoDirective, RouterLink, Button],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './empty-library.html',
  styleUrl: './empty-library.scss',
})
export class EmptyLibrary {}
