import { findJourneys, stopsReachableFrom } from './journey';
import { matchByName, normalizeText } from './guide';
import { stopIndex, type Dataset, type NameSet } from './derive';
import { parseHHMM, runsOn, type IstNow } from './time';
import type { CommunityBus } from './community';

export type SearchResult =
  | {
      kind: 'verified';
      departed?: boolean;
      key: string;
      busNumber: string;
      routeName: NameSet;
      departure: string;
      arriveAt: string;
      minutesAway: number;
      routeId: string;
      tripId: string;
      fromStopId: string;
    }
  | {
      kind: 'community';
      departed?: boolean;
      key: string;
      busNumber: string;
      busName: string;
      fromText: string;
      toText: string;
      departure: string;
      minutesAway: number;
      photoUrl?: string;
    };

/** Community text matching is forgiving: the typed text must appear in the entry, either way round. */
export function textMatches(typed: string, entry: string): boolean {
  const a = normalizeText(typed);
  const b = normalizeText(entry);
  if (a.length < 2 || b.length < 2) return false;
  return b.includes(a) || a.includes(b);
}

/** Community entries that run today and leave after `now`, matching both places. */
export function communityMatches(list: CommunityBus[], fromText: string, toText: string, now: IstNow): SearchResult[] {
  const out: SearchResult[] = [];
  for (const c of list) {
    if (c.status !== 'active') continue;
    if (!runsOn(c.days, now.weekday)) continue;
    if (!textMatches(fromText, c.fromText) || !textMatches(toText, c.toText)) continue;
    const dep = parseHHMM(c.departure);
    if (dep === null) continue;
    out.push({
      kind: 'community',
      key: `c-${c.id}`,
      busNumber: c.busNumber,
      busName: c.busName,
      fromText: c.fromText,
      toText: c.toText,
      departure: c.departure,
      minutesAway: dep - now.minutes,
      departed: dep < now.minutes,
      photoUrl: c.verified && c.photoStatus === 'approved' ? c.photoUrl : undefined,
    });
  }
  return out;
}

/**
 * Verified journeys: places typed by the passenger are matched to known stops,
 * then the same journey search used by the verified timetable runs for each pair.
 */
export function verifiedMatches(ds: Dataset, fromText: string, toText: string, now: IstNow): SearchResult[] {
  const stops = stopIndex(ds.routes);
  const fromHits = matchByName(fromText, stops, 5);
  const toHits = matchByName(toText, stops, 5);
  const out: SearchResult[] = [];
  const seen = new Set<string>();
  for (const f of fromHits) {
    for (const t of toHits) {
      if (f.stopId === t.stopId) continue;
      const reachable = stopsReachableFrom(ds, f.stopId);
      if (!reachable.some((s) => s.stopId === t.stopId)) continue;
      // Upcoming trips first, then the whole day so earlier trips are listed too.
      const upcoming = findJourneys(ds, f.stopId, t.stopId, now).map((j) => ({ j, departed: false }));
      const allDay = findJourneys(ds, f.stopId, t.stopId, { ...now, minutes: 0 }).map((j) => ({ j, departed: true }));
      for (const { j, departed } of [...upcoming, ...allDay]) {
        const key = `v-${j.routeId}-${j.tripId}-${f.stopId}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const route = ds.routes.find((r) => r.id === j.routeId);
        out.push({
          kind: 'verified',
          key,
          busNumber: route?.busNumber ?? '',
          routeName: j.routeName,
          departure: j.board.display,
          arriveAt: j.arriveAt,
          minutesAway: j.board.minutesAway,
          departed,
          routeId: j.routeId,
          tripId: j.tripId,
          fromStopId: f.stopId,
        });
      }
    }
  }
  return out;
}

/** Both places are required. Verified results come first, then community results, soonest first. */
export function searchBuses(
  ds: Dataset,
  community: CommunityBus[],
  fromText: string,
  toText: string,
  now: IstNow,
): SearchResult[] {
  if (normalizeText(fromText).length < 2 || normalizeText(toText).length < 2) return [];
  // Buses still to come are listed first, then the ones that have already left today.
  const order = (a: SearchResult, b: SearchResult) =>
    Number(a.departed) - Number(b.departed) || a.minutesAway - b.minutesAway;
  const verified = verifiedMatches(ds, fromText, toText, now).sort(order);
  const comm = communityMatches(community, fromText, toText, now).sort(order);
  return [...verified, ...comm];
}
