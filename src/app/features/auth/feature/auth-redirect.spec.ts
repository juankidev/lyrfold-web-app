import { describe, expect, it } from 'vitest';

import { safeReturnUrl } from './auth-redirect';

describe('safeReturnUrl', () => {
  it.each(['/poems/p1/editor', '/poems/new', '/poems/p1/review?tab=2'])(
    'keeps the app path %s',
    (url) => {
      expect(safeReturnUrl(url)).toBe(url);
    },
  );

  it.each([
    ['https://evil.example/', 'an absolute URL'],
    ['//evil.example/', 'a protocol-relative URL'],
    ['/\\evil.example', 'a backslash host'],
    ['/poems\\..\\x', 'a backslash anywhere'],
    ['javascript:alert(1)', 'a script URL'],
    ['poems/new', 'a relative path'],
    ['/a\nb', 'a control character'],
    ['', 'an empty value'],
  ])('rejects %s (%s)', (url) => {
    expect(safeReturnUrl(url)).toBeNull();
  });

  it('rejects anything that is not a string', () => {
    expect(safeReturnUrl(undefined)).toBeNull();
    expect(safeReturnUrl(['/poems/new'])).toBeNull();
  });

  it('does not return to the library, a sign-in page or the welcome step', () => {
    expect(safeReturnUrl('/')).toBeNull();
    expect(safeReturnUrl('/welcome')).toBeNull();
    expect(safeReturnUrl('/sign-in')).toBeNull();
    expect(safeReturnUrl('/sign-up?x=1')).toBeNull();
  });
});
