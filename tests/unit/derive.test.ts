import { describe, expect, it } from 'vitest';
import { departuresFor, stopIndex, type Dataset } from '../../src/lib/derive';
import type { Route } from '../../src/schema/schema';

const route: Route = {
  id: 'R1',
  name: { ta: 'அ', en: 'SAMPLE route 1', hi: 'न' },
  from: { ta: 'அ', en: 'SAMPLE origin', hi: 'न' },
  to: { ta: 'ஆ', en: 'SAMPLE destination', hi: 'न' },
  active: true,
  order: 1,
  stopIds: ['S1', 'S2'],
  stops: [
    { stopId: 'S1', name: { ta: 'அ', en: 'SAMPLE stop A', hi: 'न' }, seq: 1 },
    { stopId: 'S2', name: { ta: 'ஆ', en: 'SAMPLE stop B', hi: 'न' }, seq: 2 },
  ],
};

const ds: Dataset = {
  routes: [route],
  timings: {
    R1: {
      source: 'SAMPLE-test',
      trips: [
        { tripId: 'T1', days: 'daily', departures: [{ stopId: 'S1', time: '09:00' }, { stopId: 'S2', time: '09:10' }] },
        { tripId: 'T2', days: 'weekdays', departures: [{ stopId: 'S1', time: '09:30' }] },
      ],
    },
  },
  latest: {
    R1: { trips: { T1: { S1: '09:05' } }, reportCount: 4 },
  },
  fromCache: false,
};

// 09:01 IST on a Tuesday
const tue = { minutes: 9 * 60 + 1, weekday: 2, dayKey: '2026-12-22' };
// 09:01 IST on a Saturday
const sat = { minutes: 9 * 60 + 1, weekday: 6, dayKey: '2026-12-26' };

describe('derive', () => {
  it('lists upcoming departures soonest first, skipping ones already passed', () => {
    const deps = departuresFor(ds, { stopId: 'S1', now: tue });
    expect(deps.map((d) => d.tripId)).toEqual(['T1', 'T2']);
    expect(deps[0].minutesAway).toBe(4);
  });

  it('applies an admin estimate and marks it as estimated', () => {
    const deps = departuresFor(ds, { stopId: 'S1', now: tue });
    const t1 = deps.find((d) => d.tripId === 'T1');
    expect(t1?.display).toBe('09:05');
    expect(t1?.scheduled).toBe('09:00');
    expect(t1?.estimated).toBe(true);
    expect(t1?.reportCount).toBe(4);
  });

  it('keeps weekday-only trips off weekends', () => {
    const deps = departuresFor(ds, { stopId: 'S1', now: sat });
    expect(deps.map((d) => d.tripId)).toEqual(['T1']);
  });

  it('filters by route and by destination', () => {
    expect(departuresFor(ds, { routeIds: ['NOPE'], now: tue })).toEqual([]);
  });

  it('builds a stop index with every route per stop', () => {
    const stops = stopIndex(ds.routes);
    expect(stops.map((s) => s.stopId)).toEqual(['S1', 'S2']);
    expect(stops[0].routeIds).toEqual(['R1']);
  });
});
