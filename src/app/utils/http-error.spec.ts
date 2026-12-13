import { HttpErrorResponse } from '@angular/common/http';
import { apiErrorMessage } from './http-error';

describe('apiErrorMessage', () => {
  it('uses the server error field', () => {
    const err = new HttpErrorResponse({ status: 409, error: { error: 'Phone number already registered' } });
    expect(apiErrorMessage(err, 'fallback')).toBe('Phone number already registered');
  });

  it('falls back when there is no error body', () => {
    expect(apiErrorMessage(new HttpErrorResponse({ status: 500 }), 'fallback')).toBe('fallback');
    expect(apiErrorMessage(new Error('x'), 'fallback')).toBe('fallback');
  });
});
