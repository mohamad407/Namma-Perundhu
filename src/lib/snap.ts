/** Moves a shared position onto the nearest road for display. The stored value is not changed. */
const cache = new Map<string, [number, number]>();

export async function snapToRoad(lat: number, lng: number): Promise<[number, number]> {
  const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;
  const known = cache.get(key);
  if (known) return known;
  try {
    const res = await fetch(`https://router.project-osrm.org/nearest/v1/driving/${lng},${lat}`, { signal: AbortSignal.timeout(4000) });
    const data = (await res.json()) as { waypoints?: { location: [number, number]; distance: number }[] };
    const w = data.waypoints?.[0];
    // Further than 60 m from any road: keep the real position rather than guess.
    const out: [number, number] = w && w.distance <= 60 ? [w.location[1], w.location[0]] : [lat, lng];
    cache.set(key, out);
    return out;
  } catch {
    return [lat, lng];
  }
}
