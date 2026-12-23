import { describe, expect, it } from 'vitest';
import { RouteSchema, TimingsSchema } from '../../src/schema/schema';

const name = { ta: 'அ', en: 'A', hi: 'अ' };
const validRoute = {
  name,
  from: name,
  to: name,
  active: true,
  order: 1,
  stopIds: ['S1', 'S2'],
  stops: [
    { stopId: 'S1', name, seq: 1 },
    { stopId: 'S2', name, seq: 2 },
  ],
};

describe('schema', () => {
  it('accepts a valid route', () => {
    expect(RouteSchema.safeParse(validRoute).success).toBe(true);
  });

  it('rejects a stop that is not listed in stopIds', () => {
    const bad = { ...validRoute, stopIds: ['S1'] };
    expect(RouteSchema.safeParse(bad).success).toBe(false);
  });

  it('rejects a route with missing Hindi name', () => {
    const bad = { ...validRoute, name: { ta: 'அ', en: 'A' } };
    expect(RouteSchema.safeParse(bad).success).toBe(false);
  });

  it('requires HH:MM times in timetables', () => {
    const ok = { source: 'admin', trips: [{ tripId: 'T1', days: 'daily', departures: [{ stopId: 'S1', time: '06:10' }] }] };
    const bad = { source: 'admin', trips: [{ tripId: 'T1', days: 'daily', departures: [{ stopId: 'S1', time: '6.10am' }] }] };
    expect(TimingsSchema.safeParse(ok).success).toBe(true);
    expect(TimingsSchema.safeParse(bad).success).toBe(false);
  });
});
