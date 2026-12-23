import { scheduleFor, stopIndex, type Dataset, type Departure, type NameSet, type StopEntry } from './derive';
import { parseHHMM, runsOn, type IstNow } from './time';

export type Journey = {
  routeId: string;
  tripId: string;
  routeName: NameSet;
  board: Departure;
  arriveAt: string;
};

/** Stops a rider can reach from a boarding stop, along any route that serves it, in travel order. */
export function stopsReachableFrom(ds: Dataset, fromStopId: string): StopEntry[] {
  const reach = new Map<string, StopEntry>();
  for (const route of ds.routes) {
    const from = route.stops.find((s) => s.stopId === fromStopId);
    if (!from) continue;
    for (const s of route.stops) {
      if (s.seq <= from.seq) continue;
      const e = reach.get(s.stopId) ?? { stopId: s.stopId, name: s.name, routeIds: [] };
      e.routeIds.push(route.id);
      reach.set(s.stopId, e);
    }
  }
  return [...reach.values()].sort((a, b) => a.name.en.localeCompare(b.name.en));
}

/**
 * Trips that board at `fromStopId` and reach `toStopId` later on the same trip.
 * Only upcoming boardings are returned, soonest first. Admin estimates are applied.
 */
export function findJourneys(ds: Dataset, fromStopId: string, toStopId: string, now: IstNow): Journey[] {
  const out: Journey[] = [];
  for (const route of ds.routes) {
    const from = route.stops.find((s) => s.stopId === fromStopId);
    const to = route.stops.find((s) => s.stopId === toStopId);
    if (!from || !to || from.seq >= to.seq) continue;
    const tm = ds.timings[route.id];
    if (!tm) continue;

    for (const trip of tm.trips) {
      if (!runsOn(trip.days, now.weekday)) continue;
      const board = scheduleFor(ds, route.id, trip.tripId, fromStopId, now);
      const arrive = scheduleFor(ds, route.id, trip.tripId, toStopId, now);
      if (!board || !arrive || board.minutesAway < 0) continue;
      const b = parseHHMM(board.display);
      const a = parseHHMM(arrive.display);
      if (b === null || a === null || a <= b) continue;
      out.push({
        routeId: route.id,
        tripId: trip.tripId,
        routeName: route.name,
        board,
        arriveAt: arrive.display,
      });
    }
  }
  return out.sort((x, y) => x.board.minutesAway - y.board.minutesAway);
}

export function stopNameOf(ds: Dataset, stopId: string): NameSet | undefined {
  return stopIndex(ds.routes).find((s) => s.stopId === stopId)?.name;
}
