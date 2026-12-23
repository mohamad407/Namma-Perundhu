import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from './firebase';
import { APP_VERSION } from './constants';
import type { ReportPoint } from './median';

export type ReportInput = { routeId: string; tripId: string; stopId: string; busSeenAt: Date };

/** Writes the report and the cooldown stamp in one batch. Resolves when the server accepts it. */
export function submitReport(uid: string, input: ReportInput): Promise<void> {
  const batch = writeBatch(db);
  batch.set(doc(collection(db, 'reports')), {
    routeId: input.routeId,
    stopId: input.stopId,
    tripId: input.tripId,
    busSeenAt: Timestamp.fromDate(input.busSeenAt),
    createdAt: serverTimestamp(),
    uid,
    status: 'valid',
    appVersion: APP_VERSION,
  });
  batch.update(doc(db, 'users', uid), { lastReportAt: serverTimestamp() });
  return batch.commit();
}

export type AdminReport = {
  id: string;
  routeId: string;
  stopId: string;
  tripId?: string;
  status: string;
  uid: string;
  appVersion?: string;
  createdAt: Date | null;
  busSeenAt: Date | null;
};

function toDate(v: unknown): Date | null {
  return v instanceof Timestamp ? v.toDate() : null;
}

export async function listReports(from: Date, to: Date): Promise<AdminReport[]> {
  const snap = await getDocs(
    query(
      collection(db, 'reports'),
      where('createdAt', '>=', Timestamp.fromDate(from)),
      where('createdAt', '<=', Timestamp.fromDate(to)),
      orderBy('createdAt', 'desc'),
      limit(500),
    ),
  );
  return snap.docs.map((d) => {
    const x = d.data();
    return {
      id: d.id,
      routeId: String(x.routeId ?? ''),
      stopId: String(x.stopId ?? ''),
      tripId: typeof x.tripId === 'string' ? x.tripId : undefined,
      status: String(x.status ?? ''),
      uid: String(x.uid ?? ''),
      appVersion: typeof x.appVersion === 'string' ? x.appVersion : undefined,
      createdAt: toDate(x.createdAt),
      busSeenAt: toDate(x.busSeenAt),
    };
  });
}

/** Valid reports for one route since a point in time. Used by "Update timings". */
export async function listValidReportsSince(routeId: string, since: Timestamp): Promise<ReportPoint[]> {
  const snap = await getDocs(
    query(
      collection(db, 'reports'),
      where('routeId', '==', routeId),
      where('status', '==', 'valid'),
      where('busSeenAt', '>=', since),
    ),
  );
  const out: ReportPoint[] = [];
  snap.forEach((d) => {
    const x = d.data();
    const seen = toDate(x.busSeenAt);
    if (seen && typeof x.stopId === 'string') {
      out.push({ routeId, tripId: typeof x.tripId === 'string' ? x.tripId : undefined, stopId: x.stopId, busSeenAt: seen });
    }
  });
  return out;
}

export async function adminRemoveReport(id: string): Promise<void> {
  await updateDoc(doc(db, 'reports', id), { status: 'removed' });
}

export async function adminSetBlocked(uid: string, blocked: boolean): Promise<void> {
  await updateDoc(doc(db, 'users', uid), { blocked });
}
