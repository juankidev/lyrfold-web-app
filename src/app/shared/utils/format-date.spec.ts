import { describe, expect, it } from 'vitest';

import { formatDayAndTime, formatShortDate, formatTime } from './format-date';

describe('formatShortDate', () => {
  const date = new Date('2026-12-03T12:00:00Z');

  it('formats the date in the given language', () => {
    expect(formatShortDate(date, 'en')).toBe('Dec 3, 2026');
    expect(formatShortDate(date, 'es')).toMatch(/^3 dic\.? 2026$/);
  });

  it('falls back to a readable value for an unknown language tag', () => {
    expect(formatShortDate(date, 'xx-invalid-tag-!')).toContain('2026');
  });
});

describe('formatTime and formatDayAndTime', () => {
  const date = new Date(2026, 11, 3, 9, 5); // local time, so the test does not depend on the time zone

  it('uses the 24-hour clock with two digits', () => {
    expect(formatTime(date, 'en')).toBe('09:05');
    expect(formatTime(date, 'es')).toBe('09:05');
  });

  it('puts the day before the time, in the given language', () => {
    expect(formatDayAndTime(date, 'en')).toMatch(/^Dec 3,? (at )?09:05$/);
    expect(formatDayAndTime(date, 'es')).toMatch(/^3 dic\.?,? 09:05$/);
  });

  it('falls back for an unknown language tag', () => {
    expect(formatTime(date, 'xx-invalid-tag-!')).toContain('05');
  });
});
