import { HttpErrorResponse } from '@angular/common/http';

/**
 * The stable code of an API error (`{ "error": { "code": "..." } }`), or null when the failure
 * has none (network down, a server crash). The code is what screens translate, never the
 * server's message.
 */
export function apiErrorCode(error: unknown): string | null {
  if (!(error instanceof HttpErrorResponse)) return null;
  const code = (error.error as { error?: { code?: unknown } } | null)?.error?.code;
  return typeof code === 'string' ? code : null;
}
