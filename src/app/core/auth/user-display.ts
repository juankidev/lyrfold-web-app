import { AuthUser } from './auth-api';

function clean(value: string | null | undefined): string {
  return value?.trim() ?? '';
}

function firstLetter(value: string): string {
  return (Array.from(value)[0] ?? '').toLocaleUpperCase();
}

/** "First Last" from the two form fields: trimmed, joined by a single space. */
export function composeName(firstName: string, lastName: string): string {
  return [clean(firstName), clean(lastName)].filter(Boolean).join(' ');
}

/** How the app greets someone: first name, else the full name (older accounts), else the email. */
export function displayName(user: AuthUser): string {
  return clean(user.firstName) || clean(user.name) || user.email;
}

/**
 * One or two capital letters for a placeholder avatar: first letter of the first and last name.
 * Accounts without separate names use the words of `name`, and finally the email.
 */
export function initialsOf(user: AuthUser): string {
  let first = clean(user.firstName);
  let last = clean(user.lastName);
  if (!first && !last) {
    const words = clean(user.name).split(/\s+/).filter(Boolean);
    first = words[0] ?? '';
    last = words.length > 1 ? words[words.length - 1] : '';
  }
  return firstLetter(first) + firstLetter(last) || firstLetter(user.email);
}
