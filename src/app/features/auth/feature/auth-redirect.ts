import { returnTo } from '../../../core/auth/auth.interceptor';

/**
 * Where to go after signing in, from the `returnUrl` query parameter, or null for the library.
 *
 * The parameter comes from the address bar, so anyone can craft it. Only an app path is
 * accepted: it starts with one `/` and has no backslash or control character (browsers treat
 * `//host` and `/\host` as another site). The pages that are not worth returning to (the
 * library itself, the sign-in pages) are dropped by the same rule the guard and the
 * interceptor use when they write the parameter.
 */
export function safeReturnUrl(value: unknown): string | null {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//')) return null;
  const unsafe = Array.from(value).some((char) => {
    const code = char.charCodeAt(0);
    return char === '\\' || code < 32 || code === 127;
  });
  if (unsafe) return null;
  return returnTo(value)?.returnUrl ?? null;
}
