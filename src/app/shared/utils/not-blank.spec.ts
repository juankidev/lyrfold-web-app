import { FormControl } from '@angular/forms';
import { describe, expect, it } from 'vitest';

import { notBlank } from './not-blank';

describe('notBlank', () => {
  it.each(['', '   ', '\t\n'])('rejects %j as empty', (value) => {
    expect(notBlank(new FormControl(value))).toEqual({ required: true });
  });

  it('rejects a missing value', () => {
    expect(notBlank(new FormControl(null))).toEqual({ required: true });
  });

  it('accepts text, even with spaces around it', () => {
    expect(notBlank(new FormControl(' Ada '))).toBeNull();
  });
});
