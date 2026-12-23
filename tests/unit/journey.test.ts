import { describe, expect, it } from 'vitest';
import { findJourneys, stopsReachableFrom } from '../../src/lib/journey';
import type { Dataset } from '../../src/lib/derive';
import type { Route } from '../../src/schema/schema';

const n = (x: string) => ({ ta: x, en: x, hi: x });
const route: Route = {
  id: 'R1',
  name: n('Route 1'),
  from: n('Start'),
  to: n('End'),
  active: true,
  order: 1,
  stopIds: ['A', 'B', 'C'],
  stops: [
    { stopId: 'A', name: n('Stop A'), seq: 1 },
    { stopId: 'B', name: n('Stop B'), seq: 2 },
    { stopId: 'C', name: n('Stop C'), seq: 3 },
  ],
};

const ds: Dataset = {
  routes: [route],
  timings: {
    R1: {
      source: 'admin',
      trips: [
        {
          tripId: 'T1',
          days: 'daily',
          departures: [
            { stopId: 'A', time: '09:00' },
            { stopId: 'B', time: '09:10' },
            { stopId: 'C', time: '09:20' },
          ],
        },
        { tripId: 'T2', days: 'weekdays', departures: [{ stopId: 'A', time: '09:30' }, { stopId: 'C', time: '09:50' }] },
      ],
    },
  },
  latest: {},
  fromCache: false,
};

const tue = { minutes: 8 * 60 + 50, weekday: 2, dayKey: '2026-12-22' };
const sat = { minutes: 8 * 60 + 50, weekday: 6, dayKey: '2026-12-26' };

describe('journey search', () => {
  it('lists stops reachable from a boarding stop, in travel order only', () => {
    expect(stopsReachableFrom(ds, 'A').map((s) => s.stopId)).toEqual(['B', 'C']);
    expect(stopsReachableFrom(ds, 'C')).toEqual([]);
  });

  it('finds a bus from A to C with boarding and arrival times', () => {
    const js = findJourneys(ds, 'A', 'C', tue);
    expect(js.map((j) => j.tripId)).toEqual(['T1', 'T2']);
    expect(js[0].board.display).toBe('09:00');
    expect(js[0].arriveAt).toBe('09:20');
    expect(js[0].board.minutesAway).toBe(10);
  });

  it('never returns a journey in the wrong direction', () => {
    expect(findJourneys(ds, 'C', 'A', tue)).toEqual([]);
  });

  it('skips weekday-only trips on weekends', () => {
    expect(findJourneys(ds, 'A', 'C', sat).map((j) => j.tripId)).toEqual(['T1']);
  });

  it('returns nothing when the boarding stop is not on any route', () => {
    expect(findJourneys(ds, 'Z', 'C', tue)).toEqual([]);
  });

  it('does not show buses that already left', () => {
    const late = { minutes: 9 * 60 + 5, weekday: 2, dayKey: '2026-12-22' };
    expect(findJourneys(ds, 'A', 'C', late).map((j) => j.tripId)).toEqual(['T2']);
  });
});
