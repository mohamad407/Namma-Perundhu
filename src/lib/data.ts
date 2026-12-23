import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import { db } from './firebase';
import { LatestSchema, RouteSchema, TimingsSchema, type Route } from '../schema/schema';
import type { Dataset } from './derive';

/**
 * Loads the public timetable. Read budget on a cold visit: 1 routes query
 * plus 2 document reads per active route. Firestore offline cache serves repeat visits.
 */
export async function loadDataset(): Promise<Dataset> {
  const routesSnap = await getDocs(query(collection(db, 'routes'), where('active', '==', true)));
  const routes: Route[] = [];
  routesSnap.forEach((d) => {
    const parsed = RouteSchema.safeParse(d.data());
    if (parsed.success) routes.push({ id: d.id, ...parsed.data });
  });
  routes.sort((a, b) => a.order - b.order);

  const timings: Dataset['timings'] = {};
  const latest: Dataset['latest'] = {};
  await Promise.all(
    routes.map(async (r) => {
      const [t, l] = await Promise.all([getDoc(doc(db, 'timings', r.id)), getDoc(doc(db, 'latest', r.id))]);
      if (t.exists()) {
        const p = TimingsSchema.safeParse(t.data());
        if (p.success) timings[r.id] = p.data;
      }
      if (l.exists()) {
        const p = LatestSchema.safeParse(l.data());
        if (p.success) latest[r.id] = { ...p.data, updatedAt: l.data().updatedAt };
      }
    }),
  );

  return { routes, timings, latest, fromCache: routesSnap.metadata.fromCache };
}
