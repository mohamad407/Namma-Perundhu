import type { Latest, Route, Timings } from '../schema/schema';
import { parseHHMM, runsOn, type IstNow } from './time';

export type NameSet = { ta: string; en: string; hi: string };

export type Dataset = {
  routes: Route[];
  timings: Record<string, Timings>;
  latest: Record<string, Latest>;
  fromCache: boolean;
};

export type Departure = {
  routeId: string;
  tripId: string;
  stopId: string;
  routeName: NameSet;
  stopName: NameSet;
  from: NameSet;
  to: NameSet;
  scheduled: string;
  display: string;
  estimated: boolean;
  minutesAway: number;
  reportCount: number;
};

export function pick(name: NameSet, lang: string): string {
  const v = name[lang as keyof NameSet];
  return v || name.en;
}

export function findRoute(ds: Dataset, routeId: string): Route | undefined {
  return ds.routes.find((r) => r.id === routeId);
}

/** One scheduled trip at one stop, with any admin estimate applied. Ignores the clock. */
export function scheduleFor(
  ds: Dataset,
  routeId: string,
  tripId: string,
  stopId: string,
  now: IstNow,
): Departure | null {
  const route = findRoute(ds, routeId);
  const tm = ds.timings[routeId];
  if (!route || !tm) return null;
  const trip = tm.trips.find((t) => t.tripId === tripId);
  if (!trip || !runsOn(trip.days, now.weekday)) return null;
  const dep = trip.departures.find((d) => d.stopId === stopId);
  const stop = route.stops.find((s) => s.stopId === stopId);
  const sched = dep ? parseHHMM(dep.time) : null;
  if (!dep || !stop || sched === null) return null;

  const est = ds.latest[routeId]?.trips[tripId]?.[stopId];
  const estMin = est ? parseHHMM(est) : null;
  const shown = estMin ?? sched;

  return {
    routeId,
    tripId,
    stopId,
    routeName: route.name,
    stopName: stop.name,
    from: route.from,
    to: route.to,
    scheduled: dep.time,
    display: estMin !== null && est ? est : dep.time,
    estimated: estMin !== null,
    minutesAway: shown - now.minutes,
    reportCount: ds.latest[routeId]?.reportCount ?? 0,
  };
}

/** Upcoming departures (not yet passed), soonest first. */
export function departuresFor(
  ds: Dataset,
  opts: { stopId?: string; routeIds?: string[]; now: IstNow },
): Departure[] {
  const out: Departure[] = [];
  for (const route of ds.routes) {
    if (opts.routeIds && !opts.routeIds.includes(route.id)) continue;
    const tm = ds.timings[route.id];
    if (!tm) continue;
    for (const trip of tm.trips) {
      for (const dep of trip.departures) {
        if (opts.stopId && dep.stopId !== opts.stopId) continue;
        const d = scheduleFor(ds, route.id, trip.tripId, dep.stopId, opts.now);
        if (d && d.minutesAway >= 0) out.push(d);
      }
    }
  }
  return out.sort((a, b) => a.minutesAway - b.minutesAway);
}

export type StopEntry = { stopId: string; name: NameSet; routeIds: string[] };

export function stopIndex(routes: Route[]): StopEntry[] {
  const map = new Map<string, StopEntry>();
  for (const r of routes) {
    for (const s of r.stops) {
      const e = map.get(s.stopId) ?? { stopId: s.stopId, name: s.name, routeIds: [] };
      e.routeIds.push(r.id);
      map.set(s.stopId, e);
    }
  }
  return [...map.values()].sort((a, b) => a.name.en.localeCompare(b.name.en));
}

