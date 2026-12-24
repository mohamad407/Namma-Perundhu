import { describe, expect, it } from 'vitest';
import { communityMatches, searchBuses, textMatches } from '../../src/lib/search';
import type { CommunityBus } from '../../src/lib/community';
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
  busNumber: 'TN-07',
  stopIds: ['A', 'B', 'C'],
  stops: [
    { stopId: 'A', name: n('Katpadi'), seq: 1 },
    { stopId: 'B', name: n('Vellore Fort'), seq: 2 },
    { stopId: 'C', name: n('Bagayam'), seq: 3 },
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
      ],
    },
  },
  latest: {},
  fromCache: false,
};
const now = { minutes: 8 * 60, weekday: 2, dayKey: '2026-12-22' };

const community = (over: Partial<CommunityBus>): CommunityBus => ({
  id: 'c1',
  busNumber: 'TN-99',
  busName: 'Community bus',
  fromText: 'Katpadi',
  toText: 'Bagayam',
  departure: '08:30',
  days: 'daily',
  verified: false,
  status: 'active',
  addedBy: 'someone',
  ...over,
});

describe('search', () => {
  it('matches typed text forgivingly, in either direction', () => {
    expect(textMatches('katpadi', 'Katpadi Junction')).toBe(true);
    expect(textMatches('Katpadi Junction', 'Katpadi')).toBe(true);
    expect(textMatches('k', 'Katpadi')).toBe(false);
    expect(textMatches('airport', 'Katpadi')).toBe(false);
  });

  it('returns verified journeys with the official bus number', () => {
    const r = searchBuses(ds, [], 'Katpadi', 'Bagayam', now);
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ kind: 'verified', busNumber: 'TN-07', departure: '09:00', arriveAt: '09:20' });
  });

  it('returns community entries that match both places, labelled as community', () => {
    const r = communityMatches([community({})], 'Katpadi', 'Bagayam', now);
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ kind: 'community', busNumber: 'TN-99', minutesAway: 30 });
  });

  it('marks entries that already left, and drops those that do not run today', () => {
    expect(communityMatches([community({ departure: '07:00' })], 'Katpadi', 'Bagayam', now)[0]).toMatchObject({ departed: true });
    expect(communityMatches([community({ days: 'weekdays' })], 'Katpadi', 'Bagayam', { ...now, weekday: 6 })).toEqual([]);
  });

  it('ignores removed community entries', () => {
    expect(communityMatches([community({ status: 'removed' })], 'Katpadi', 'Bagayam', now)).toEqual([]);
  });

  it('shows a photo only after it is approved', () => {
    const pending = community({ photoUrl: 'https://res.cloudinary.com/x/a.jpg', photoStatus: 'pending' });
    const approved = community({ photoUrl: 'https://res.cloudinary.com/x/a.jpg', photoStatus: 'approved', verified: true });
    expect(communityMatches([pending], 'Katpadi', 'Bagayam', now)[0]).toMatchObject({ photoUrl: undefined });
    expect(communityMatches([approved], 'Katpadi', 'Bagayam', now)[0]).toMatchObject({ photoUrl: 'https://res.cloudinary.com/x/a.jpg' });
  });

  it('needs both places before it searches', () => {
    expect(searchBuses(ds, [community({})], 'Katpadi', '', now)).toEqual([]);
  });
});
