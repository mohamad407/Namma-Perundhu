import { describe, expect, it } from 'vitest';
import { validateCommunityInput, type CommunityInput } from '../../src/lib/community';
import { roundCoord, normalizeBusNumber } from '../../src/lib/live';

const ok: CommunityInput = {
  busNumber: ' tn-01 ',
  busName: 'City express',
  fromText: 'Katpadi',
  toText: 'Bagayam',
  departure: '06:30',
  days: 'daily',
};

describe('community bus validation', () => {
  it('accepts a complete entry and normalises the bus number', () => {
    const r = validateCommunityInput(ok);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.busNumber).toBe('TN-01');
  });

  it('requires bus number, both places and a time', () => {
    expect(validateCommunityInput({ ...ok, busNumber: '  ' })).toMatchObject({ ok: false, field: 'busNumber', reason: 'required' });
    expect(validateCommunityInput({ ...ok, fromText: '' })).toMatchObject({ ok: false, field: 'fromText', reason: 'required' });
    expect(validateCommunityInput({ ...ok, toText: '' })).toMatchObject({ ok: false, field: 'toText', reason: 'required' });
  });

  it('rejects times that are not HH:MM on a 24-hour clock', () => {
    expect(validateCommunityInput({ ...ok, departure: '6:30' })).toMatchObject({ ok: false, reason: 'time' });
    expect(validateCommunityInput({ ...ok, departure: '25:00' })).toMatchObject({ ok: false, reason: 'time' });
    expect(validateCommunityInput({ ...ok, departure: '23:59' }).ok).toBe(true);
  });

  it('refuses the same place as start and destination', () => {
    expect(validateCommunityInput({ ...ok, toText: ' katpadi ' })).toMatchObject({ ok: false, field: 'toText', reason: 'invalid' });
  });

  it('refuses bus numbers with symbols that could be used for injection', () => {
    expect(validateCommunityInput({ ...ok, busNumber: '1 OR 1=1' })).toMatchObject({ ok: false, reason: 'invalid' });
    expect(validateCommunityInput({ ...ok, busNumber: '<b>' })).toMatchObject({ ok: false, reason: 'invalid' });
  });

  it('enforces length limits', () => {
    expect(validateCommunityInput({ ...ok, busName: 'x'.repeat(81) })).toMatchObject({ ok: false, reason: 'length' });
    expect(validateCommunityInput({ ...ok, fromText: 'x'.repeat(81) })).toMatchObject({ ok: false, reason: 'length' });
  });

  it('accepts only Cloudinary photo addresses', () => {
    expect(validateCommunityInput({ ...ok, photoUrl: 'https://res.cloudinary.com/x/y.jpg' }).ok).toBe(true);
    expect(validateCommunityInput({ ...ok, photoUrl: 'https://evil.example/y.jpg' }).ok).toBe(false);
  });
});

describe('live sighting helpers', () => {
  it('rounds coordinates to about 11 metres', () => {
    expect(roundCoord(12.916543219)).toBe(12.9165);
    expect(roundCoord(79.13251)).toBe(79.1325);
  });

  it('normalises bus numbers for matching', () => {
    expect(normalizeBusNumber(' tn 01 ')).toBe('TN01');
  });
});
