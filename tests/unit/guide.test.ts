import { describe, expect, it } from 'vitest';
import { matchByName, normalizeText } from '../../src/lib/guide';

const stops = [
  { stopId: 'S1', name: { ta: 'காட்பாடி', en: 'Katpadi', hi: 'कटपाडी' } },
  { stopId: 'S2', name: { ta: 'பாகாயம்', en: 'Bagayam', hi: 'बागायम' } },
  { stopId: 'S3', name: { ta: 'வேலூர்', en: 'Vellore Fort', hi: 'वेल्लोर' } },
];

describe('guide matching', () => {
  it('normalises case and punctuation', () => {
    expect(normalizeText('  Katpadi!! ')).toBe('katpadi');
  });

  it('matches English, Tamil and Hindi names', () => {
    expect(matchByName('katpadi', stops).map((s) => s.stopId)).toEqual(['S1']);
    expect(matchByName('பாகாயம்', stops).map((s) => s.stopId)).toEqual(['S2']);
    expect(matchByName('बागायम', stops).map((s) => s.stopId)).toEqual(['S2']);
  });

  it('matches partial words', () => {
    expect(matchByName('fort', stops).map((s) => s.stopId)).toEqual(['S3']);
  });

  it('never guesses on very short input', () => {
    expect(matchByName('k', stops)).toEqual([]);
  });

  it('returns nothing when nothing fits, so the guide falls back to buttons', () => {
    expect(matchByName('airport', stops)).toEqual([]);
  });
});
