import { departuresFor, type Dataset, type NameSet } from './derive';
import type { IstNow } from './time';

export function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Matches typed text against English, Tamil and Hindi names. Never guesses when the text is too short. */
export function matchByName<T extends { name: NameSet }>(query: string, items: T[], limit = 5): T[] {
  const q = normalizeText(query);
  if (q.length < 2) return [];
  return items
    .filter((it) =>
      Object.values(it.name).some((raw) => {
        const n = normalizeText(raw);
        return n.length >= 2 && (n.includes(q) || (q.length >= 4 && q.includes(n)));
      }),
    )
    .slice(0, limit);
}

/** Compact, app-data-only context for the optional AI answer path. */
export function buildAiContext(ds: Dataset, now: IstNow, lang: string): string {
  const routes = ds.routes.map((r) => ({
    route: r.name.en,
    from: r.from.en,
    to: r.to.en,
    stops: r.stops.map((s) => s.name.en),
  }));
  const nextDepartures = departuresFor(ds, { now })
    .slice(0, 12)
    .map((d) => ({
      route: d.routeName.en,
      stop: d.stopName.en,
      time: d.display,
      minutesAway: d.minutesAway,
      estimate: d.estimated,
    }));
  return JSON.stringify({ replyLanguage: lang, routes, nextDepartures }).slice(0, 6000);
}
