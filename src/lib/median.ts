import { MAX_REPORT_DEVIATION_MIN, MIN_REPORTS } from './constants';
import { formatHHMM, istNow, parseHHMM } from './time';
import type { Timings } from '../schema/schema';

export function median(xs: number[]): number | null {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 === 1 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** Wraps a minute difference into [-720, 720) so 23:55 vs 00:02 is treated as +7 minutes. */
export function wrapDelta(d: number): number {
  return ((((d + 720) % 1440) + 1440) % 1440) - 720;
}

export type ReportPoint = {
  routeId: string;
  tripId?: string;
  stopId: string;
  busSeenAt: Date;
};

export type Adjustment = {
  /** tripId -> stopId -> "HH:MM" estimate */
  trips: Record<string, Record<string, string>>;
  /** number of reports used per trip */
  counts: Record<string, number>;
  total: number;
};

/**
 * Median-based estimate per (trip, stop). Only pairs with at least `minReports`
 * valid reports get an estimate. Never presented as live tracking.
 */
export function computeAdjustments(
  timings: Timings,
  reports: ReportPoint[],
  minReports: number = MIN_REPORTS,
): Adjustment {
  const scheduled = new Map<string, number>();
  for (const trip of timings.trips) {
    for (const dep of trip.departures) {
      const m = parseHHMM(dep.time);
      if (m !== null) scheduled.set(`${trip.tripId}|${dep.stopId}`, m);
    }
  }

  const deltas = new Map<string, number[]>();
  for (const r of reports) {
    if (!r.tripId) continue;
    const key = `${r.tripId}|${r.stopId}`;
    const sched = scheduled.get(key);
    if (sched === undefined) continue;
    const delta = wrapDelta(istNow(r.busSeenAt).minutes - sched);
    if (Math.abs(delta) > MAX_REPORT_DEVIATION_MIN) continue;
    deltas.set(key, [...(deltas.get(key) ?? []), delta]);
  }

  const trips: Record<string, Record<string, string>> = {};
  const counts: Record<string, number> = {};
  let total = 0;
  for (const [key, list] of deltas) {
    if (list.length < minReports) continue;
    const [tripId, stopId] = key.split('|');
    const base = scheduled.get(key);
    const med = median(list);
    if (base === undefined || med === null) continue;
    trips[tripId] = trips[tripId] ?? {};
    trips[tripId][stopId] = formatHHMM(base + Math.round(med));
    counts[tripId] = (counts[tripId] ?? 0) + list.length;
    total += list.length;
  }
  return { trips, counts, total };
}
