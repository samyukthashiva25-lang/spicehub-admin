import { HttpErrorResponse } from '@angular/common/http';

/**
 * Extracts a human-readable message from a failed API call.
 * The backend returns errors as JSON {"error": "message"}.
 */
export function apiErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof HttpErrorResponse) {
    const body = err.error;
    if (body && typeof body === 'object' && typeof body.error === 'string' && body.error.trim()) {
      return body.error;
    }
    if (typeof body === 'string' && body.trim() && !body.trim().startsWith('<')) {
      try {
        const parsed = JSON.parse(body);
        if (parsed && typeof parsed.error === 'string') return parsed.error;
      } catch {
        return body;
      }
    }
    if (err.status === 0) return 'Cannot reach the server. Check your connection and try again.';
    if (err.status === 403) return 'You do not have permission to perform this action.';
  }
  return fallback;
}
