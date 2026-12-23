import { Timestamp, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import { LOOKBACK_MS } from './constants';
import { listValidReportsSince } from './reports';
import { computeAdjustments } from './median';
import { TimingsSchema, type Route } from '../schema/schema';

export type PublishResult = { routeId: string; reports: number; trips: number };

/**
 * Admin action. Recomputes the estimates from recent valid reports and writes
 * latest/{routeId}. Holds no user identity, only counts and times.
 */
export async function publishLatestEstimates(routes: Route[], now = Date.now()): Promise<PublishResult[]> {
  const since = Timestamp.fromMillis(now - LOOKBACK_MS);
  const results: PublishResult[] = [];
  for (const r of routes) {
    const tSnap = await getDoc(doc(db, 'timings', r.id));
    if (!tSnap.exists()) continue;
    const parsed = TimingsSchema.safeParse(tSnap.data());
    if (!parsed.success) continue;
    const reports = await listValidReportsSince(r.id, since);
    const adj = computeAdjustments(parsed.data, reports);
    await setDoc(doc(db, 'latest', r.id), {
      trips: adj.trips,
      reportCount: adj.total,
      label: 'estimate-from-reports',
      windowFrom: since,
      windowTo: Timestamp.fromMillis(now),
      updatedAt: serverTimestamp(),
    });
    results.push({ routeId: r.id, reports: adj.total, trips: Object.keys(adj.trips).length });
  }
  return results;
}
