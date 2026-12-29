import { collection, doc, getDocs, limit, query, serverTimestamp, Timestamp, where, writeBatch, updateDoc } from 'firebase/firestore';
import { db } from './firebase';

/** A position expires after this, and the security rules refuse anything longer. */
export const SIGHTING_TTL_MS = 15 * 60 * 1000;
/** Write at most this often, so the phone and the battery are not drained. */
export const SIGHTING_MIN_INTERVAL_MS = 30 * 1000;

export type Fix = { lat: number; lng: number; accuracy: number };

export type Sighting = { id: string; lat: number; lng: number; reportedAt: Date; expiresAt: Date };

/** Four decimal places is about 11 metres: enough for a bus, not a home address. */
export function roundCoord(v: number): number {
  return Math.round(v * 1e4) / 1e4;
}

export function normalizeBusNumber(s: string): string {
  return s.trim().replace(/\s+/g, '').toUpperCase();
}

function expiry(): Timestamp {
  // Kept 1 minute under the rule's limit to allow for clock differences.
  return Timestamp.fromMillis(Date.now() + SIGHTING_TTL_MS - 60_000);
}

/** Creates a sighting. The owner link lives in a private document that nobody else can read. */
export async function startSighting(uid: string, busNumber: string, fix: Fix): Promise<string> {
  const ref = doc(collection(db, 'liveSightings'));
  const batch = writeBatch(db);
  batch.set(ref, {
    busNumber,
    lat: roundCoord(fix.lat),
    lng: roundCoord(fix.lng),
    accuracy: Math.min(5000, Math.round(fix.accuracy)),
    reportedAt: serverTimestamp(),
    expiresAt: expiry(),
  });
  batch.set(doc(db, 'liveSightings', ref.id, 'private', 'owner'), { uid });
  batch.update(doc(db, 'users', uid), { lastShareAt: serverTimestamp(), lastShareId: ref.id });
  await batch.commit();
  return ref.id;
}

export async function updateSighting(id: string, fix: Fix): Promise<void> {
  await updateDoc(doc(db, 'liveSightings', id), {
    lat: roundCoord(fix.lat),
    lng: roundCoord(fix.lng),
    accuracy: Math.min(5000, Math.round(fix.accuracy)),
    reportedAt: serverTimestamp(),
    expiresAt: expiry(),
  });
}

/** Stop sharing: remove the sighting and its owner link. */
export async function stopSighting(id: string): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'liveSightings', id, 'private', 'owner'));
  batch.delete(doc(db, 'liveSightings', id));
  await batch.commit();
}

/** Positions for one bus that have not expired yet (filtered on the device, see rules note). */
export async function listSightings(busNumber: string): Promise<Sighting[]> {
  const snap = await getDocs(query(collection(db, 'liveSightings'), where('busNumber', '==', busNumber), limit(50)));
  const now = Date.now();
  const out: Sighting[] = [];
  snap.forEach((d) => {
    const x = d.data();
    const exp = x.expiresAt instanceof Timestamp ? x.expiresAt.toDate() : null;
    const rep = x.reportedAt instanceof Timestamp ? x.reportedAt.toDate() : null;
    if (exp && rep && exp.getTime() > now && typeof x.lat === 'number' && typeof x.lng === 'number') {
      out.push({ id: d.id, lat: x.lat, lng: x.lng, reportedAt: rep, expiresAt: exp });
    }
  });
  return out;
}
