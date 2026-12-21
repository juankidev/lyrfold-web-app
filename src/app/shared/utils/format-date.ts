/** Short, localized date such as "Dec 3, 2026" or "3 dic 2026". */
export function formatShortDate(date: Date, lang: string): string {
  const options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' };
  try {
    return new Intl.DateTimeFormat(lang, options).format(date);
  } catch {
    // Malformed language tag: use the runtime default instead of breaking the view.
    return new Intl.DateTimeFormat(undefined, options).format(date);
  }
}

function format(date: Date, lang: string, options: Intl.DateTimeFormatOptions): string {
  try {
    return new Intl.DateTimeFormat(lang, options).format(date);
  } catch {
    return new Intl.DateTimeFormat(undefined, options).format(date);
  }
}

/** Time of day such as "10:42", in the 24-hour clock. */
export function formatTime(date: Date, lang: string): string {
  return format(date, lang, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
}

/** Day and time such as "Dec 3, 09:15" or "3 dic, 09:15". */
export function formatDayAndTime(date: Date, lang: string): string {
  return format(date, lang, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
}
