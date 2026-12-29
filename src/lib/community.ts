import { collection, deleteDoc, doc, getDocs, limit, query, serverTimestamp, updateDoc, where, writeBatch } from 'firebase/firestore';
import { db } from './firebase';
import { normalizeText } from './guide';

export type Days = 'daily' | 'weekdays';

export type CommunityInput = {
  busNumber: string;
  busName: string;
  fromText: string;
  toText: string;
  departure: string;
  days: Days;
  photoUrl?: string;
  district?: string;
};

export type CommunityBus = CommunityInput & {
  id: string;
  verified: boolean;
  photoStatus?: 'pending' | 'approved' | 'rejected';
  status: 'active' | 'removed';
  addedBy: string;
};

export type ValidationResult =
  | { ok: true; value: CommunityInput }
  | { ok: false; field: keyof CommunityInput; reason: 'required' | 'time' | 'length' | 'invalid' };

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const BUS_RE = /^[A-Za-z0-9-]{1,12}$/;
const CLOUDINARY_RE = /^https:\/\/res\.cloudinary\.com\/.+/;

const clean = (s: string) => s.trim().replace(/\s+/g, ' ');

/** Same rules the Firestore security rules enforce, checked before the write. */
export function validateCommunityInput(input: CommunityInput): ValidationResult {
  const v: CommunityInput = {
    busNumber: clean(input.busNumber).toUpperCase(),
    busName: clean(input.busName),
    fromText: clean(input.fromText),
    toText: clean(input.toText),
    departure: input.departure.trim(),
    days: input.days,
    photoUrl: input.photoUrl,
    district: input.district,
  };
  if (!v.busNumber) return { ok: false, field: 'busNumber', reason: 'required' };
  if (!BUS_RE.test(v.busNumber)) return { ok: false, field: 'busNumber', reason: 'invalid' };
  if (v.busName.length > 80) return { ok: false, field: 'busName', reason: 'length' };
  if (!v.fromText) return { ok: false, field: 'fromText', reason: 'required' };
  if (v.fromText.length > 80) return { ok: false, field: 'fromText', reason: 'length' };
  if (!v.toText) return { ok: false, field: 'toText', reason: 'required' };
  if (v.toText.length > 80) return { ok: false, field: 'toText', reason: 'length' };
  if (normalizeText(v.fromText) === normalizeText(v.toText)) return { ok: false, field: 'toText', reason: 'invalid' };
  if (!TIME_RE.test(v.departure)) return { ok: false, field: 'departure', reason: 'time' };
  if (v.days !== 'daily' && v.days !== 'weekdays') return { ok: false, field: 'days', reason: 'required' };
  if (v.photoUrl && !CLOUDINARY_RE.test(v.photoUrl)) return { ok: false, field: 'busName', reason: 'invalid' };
  return { ok: true, value: v };
}

export async function addCommunityBus(uid: string, input: CommunityInput): Promise<string> {
  const ref = doc(collection(db, 'communityBuses'));
  const data: Record<string, unknown> = {
    busNumber: input.busNumber,
    busName: input.busName,
    fromText: input.fromText,
    toText: input.toText,
    departure: input.departure,
    days: input.days,
    status: 'active',
    verified: false,
    addedBy: uid,
    createdAt: serverTimestamp(),
  };
  if (input.district) data.district = input.district;
  if (input.photoUrl) {
    data.photoUrl = input.photoUrl;
    data.photoStatus = 'pending';
  }
  // The user record is stamped in the same write, so the database rules can limit spam.
  const batch = writeBatch(db);
  batch.set(ref, data);
  batch.update(doc(db, 'users', uid), { lastBusAt: serverTimestamp(), lastBusId: ref.id });
  await batch.commit();
  return ref.id;
}

function toCommunity(id: string, d: Record<string, unknown>): CommunityBus {
  return {
    id,
    busNumber: String(d.busNumber ?? ''),
    busName: String(d.busName ?? ''),
    fromText: String(d.fromText ?? ''),
    toText: String(d.toText ?? ''),
    departure: String(d.departure ?? ''),
    days: d.days === 'weekdays' ? 'weekdays' : 'daily',
    photoUrl: typeof d.photoUrl === 'string' ? d.photoUrl : undefined,
    photoStatus: d.photoStatus as CommunityBus['photoStatus'],
    district: typeof d.district === 'string' ? d.district : undefined,
    verified: d.verified === true,
    status: d.status === 'removed' ? 'removed' : 'active',
    addedBy: String(d.addedBy ?? ''),
  };
}

export async function listActiveCommunityBuses(): Promise<CommunityBus[]> {
  const snap = await getDocs(query(collection(db, 'communityBuses'), where('status', '==', 'active'), limit(1000)));
  return snap.docs.map((d) => toCommunity(d.id, d.data()));
}

/** Admin: verify an entry (and its photo) or remove it. */
export async function adminVerifyCommunityBus(id: string, hasPhoto: boolean): Promise<void> {
  await updateDoc(doc(db, 'communityBuses', id), {
    verified: true,
    ...(hasPhoto ? { photoStatus: 'approved' } : {}),
  });
}

export async function adminRemoveCommunityBus(id: string): Promise<void> {
  await updateDoc(doc(db, 'communityBuses', id), { status: 'removed' });
}

/** Allowed for the uploader and for admins (enforced by the database rules). */
export async function deleteCommunityBus(id: string): Promise<void> {
  await deleteDoc(doc(db, 'communityBuses', id));
}
