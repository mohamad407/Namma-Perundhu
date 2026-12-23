import { describe, expect, it } from 'vitest';
import { computeAdjustments, median, wrapDelta, type ReportPoint } from '../../src/lib/median';
import type { Timings } from '../../src/schema/schema';

// IST 10:02 = 04:32 UTC on 22 Dec 2026
const ist = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  const utcMin = h * 60 + m - 330;
  const d = new Date('2026-12-22T00:00:00Z');
  d.setUTCMinutes(utcMin);
  return d;
};

const timings: Timings = {
  source: 'SAMPLE-test',
  trips: [{ tripId: 'T1', days: 'daily', departures: [{ stopId: 'S1', time: '10:00' }] }],
};

const report = (hhmm: string): ReportPoint => ({ routeId: 'R1', tripId: 'T1', stopId: 'S1', busSeenAt: ist(hhmm) });

describe('median', () => {
  it('handles odd, even and empty lists', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([1, 2, 3, 4])).toBe(2.5);
    expect(median([])).toBeNull();
  });

  it('wraps midnight differences', () => {
    expect(wrapDelta(1430)).toBe(-10);
    expect(wrapDelta(-1430)).toBe(10);
    expect(wrapDelta(5)).toBe(5);
  });
});

describe('computeAdjustments', () => {
  it('estimates from the median once there are at least 3 valid reports', () => {
    const reports = [report('10:02'), report('10:04'), report('10:03')];
    const adj = computeAdjustments(timings, reports);
    expect(adj.trips.T1.S1).toBe('10:03');
    expect(adj.total).toBe(3);
  });

  it('does not adjust with fewer than 3 reports', () => {
    const adj = computeAdjustments(timings, [report('10:05'), report('10:06')]);
    expect(adj.trips).toEqual({});
    expect(adj.total).toBe(0);
  });

  it('ignores reports more than 90 minutes away from schedule', () => {
    const far = [report('12:30'), report('12:31'), report('12:32')];
    const adj = computeAdjustments(timings, far);
    expect(adj.trips).toEqual({});
  });

  it('ignores reports for trips or stops that are not in the timetable', () => {
    const other: ReportPoint[] = [
      { routeId: 'R1', tripId: 'TX', stopId: 'S1', busSeenAt: ist('10:02') },
      { routeId: 'R1', tripId: 'T1', stopId: 'SX', busSeenAt: ist('10:02') },
      { routeId: 'R1', stopId: 'S1', busSeenAt: ist('10:02') },
    ];
    expect(computeAdjustments(timings, other).trips).toEqual({});
  });
});
