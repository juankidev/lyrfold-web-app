import { HttpErrorResponse } from '@angular/common/http';

import { apiErrorCode } from './api-error';

describe('apiErrorCode', () => {
  it('reads the code from the API error shape', () => {
    const error = new HttpErrorResponse({
      status: 503,
      error: { error: { code: 'QUEUE_UNAVAILABLE' } },
    });

    expect(apiErrorCode(error)).toBe('QUEUE_UNAVAILABLE');
  });

  it('is null when there is no code', () => {
    expect(apiErrorCode(new HttpErrorResponse({ status: 0 }))).toBeNull();
    expect(apiErrorCode(new HttpErrorResponse({ status: 500, error: 'oops' }))).toBeNull();
    expect(
      apiErrorCode(new HttpErrorResponse({ status: 500, error: { error: { code: 5 } } })),
    ).toBeNull();
    expect(apiErrorCode(new Error('x'))).toBeNull();
    expect(apiErrorCode(null)).toBeNull();
  });
});
