import { describe, expect, it } from 'vitest';
import { formatHHMM, istNow, parseHHMM, runsOn } from '../../src/lib/time';

describe('time', () => {
  it('parses valid HH:MM and rejects bad input', () => {
    expect(parseHHMM('06:10')).toBe(370);
    expect(parseHHMM('23:59')).toBe(1439);
    expect(parseHHMM('24:00')).toBeNull();
    expect(parseHHMM('6:10')).toBeNull();
    expect(parseHHMM('ab:cd')).toBeNull();
  });

  it('formats minutes and wraps past midnight', () => {
    expect(formatHHMM(370)).toBe('06:10');
    expect(formatHHMM(1441)).toBe('00:01');
    expect(formatHHMM(-5)).toBe('23:55');
  });

  it('reads the clock in Vellore time (IST = UTC+5:30)', () => {
    // 01:00 UTC on Tuesday 22 Dec 2026 is 06:30 IST on the same day
    const now = istNow(new Date('2026-12-22T01:00:00Z'));
    expect(now.minutes).toBe(390);
    expect(now.weekday).toBe(2);
    expect(now.dayKey).toBe('2026-12-22');
  });

  it('handles the weekday boundary in IST', () => {
    // 19:00 UTC Saturday = 00:30 IST Sunday
    const sun = istNow(new Date('2026-12-26T19:00:00Z'));
    expect(sun.weekday).toBe(7);
    expect(sun.minutes).toBe(30);
  });

  it('runs weekday-only trips on Mon-Fri only', () => {
    expect(runsOn('weekdays', 5)).toBe(true);
    expect(runsOn('weekdays', 6)).toBe(false);
    expect(runsOn('daily', 7)).toBe(true);
  });
});
