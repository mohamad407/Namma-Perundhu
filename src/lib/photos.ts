import { collection, doc, getDocs, limit, query, serverTimestamp, updateDoc, where, writeBatch } from 'firebase/firestore';
import { db, loadAuth } from './firebase';
import { PHOTO_MAX_BYTES, PHOTO_MAX_DIM } from './constants';

export class PhotoTooLargeError extends Error {}

/** Photo upload needs the signing server. Without it, the option is shown as unavailable. */
export const PHOTO_UPLOAD_ENABLED = Boolean(import.meta.env.VITE_API_BASE_URL);

function toBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/jpeg', quality);
  });
}

/** Resizes and re-encodes as JPEG, stepping quality down until the file is under 200 KB. */
export async function compressImage(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, PHOTO_MAX_DIM / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas not supported');
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  for (const q of [0.8, 0.7, 0.6, 0.5, 0.4]) {
    const blob = await toBlob(canvas, q);
    if (blob.size <= PHOTO_MAX_BYTES) return blob;
  }
  throw new PhotoTooLargeError('Photo still too large after compression');
}

type SignatureResponse = {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  allowed_formats: string;
  signature: string;
};

export type UploadedImage = { secure_url: string; public_id: string; bytes: number; format: string };

/** Asks our server for a signature for the signed-in user. The Cloudinary secret stays on the server. */
async function requestUploadSignature(): Promise<SignatureResponse> {
  const API_BASE = import.meta.env.VITE_API_BASE_URL;
  if (!API_BASE) throw new Error('Photo upload is not configured');
  const { auth } = await loadAuth();
  const user = auth.currentUser;
  if (!user) throw new Error('Not signed in');
  const token = await user.getIdToken();
  const res = await fetch(`${API_BASE}/api/uploads/signature`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Signature request failed (${res.status})`);
  return (await res.json()) as SignatureResponse;
}

/** Uploads one compressed image with a server-issued signature and returns Cloudinary's record. */
export async function uploadSignedImage(blob: Blob): Promise<UploadedImage> {
  const sig = await requestUploadSignature();
  const form = new FormData();
  form.append('file', blob, 'photo.jpg');
  form.append('api_key', sig.apiKey);
  form.append('timestamp', String(sig.timestamp));
  form.append('folder', sig.folder);
  form.append('allowed_formats', sig.allowed_formats);
  form.append('signature', sig.signature);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${sig.cloudName}/image/upload`, { method: 'POST', body: form });
  if (!res.ok) throw new Error('Upload failed');
  return (await res.json()) as UploadedImage;
}

/** Route-stop photo: stored pending, hidden until an admin approves it. */
export async function uploadPhoto(uid: string, routeId: string, stopId: string, blob: Blob): Promise<void> {
  const json = await uploadSignedImage(blob);
  const batch = writeBatch(db);
  const ref = doc(collection(db, 'photos'));
  batch.set(ref, {
    routeId,
    stopId,
    url: json.secure_url,
    publicId: json.public_id,
    bytes: json.bytes,
    format: 'jpg',
    status: 'pending',
    createdAt: serverTimestamp(),
    decidedAt: null,
  });
  batch.set(doc(db, 'photos', ref.id, 'private', 'meta'), { uid });
  await batch.commit();
}

export async function listApprovedPhotos(routeId: string, stopId: string): Promise<{ id: string; url: string }[]> {
  const snap = await getDocs(
    query(
      collection(db, 'photos'),
      where('status', '==', 'approved'),
      where('routeId', '==', routeId),
      where('stopId', '==', stopId),
      limit(6),
    ),
  );
  return snap.docs.map((d) => ({ id: d.id, url: String(d.data().url) }));
}

export type PendingPhoto = { id: string; url: string; routeId: string; stopId: string };

export async function listPendingPhotos(): Promise<PendingPhoto[]> {
  const snap = await getDocs(query(collection(db, 'photos'), where('status', '==', 'pending'), limit(50)));
  return snap.docs.map((d) => ({
    id: d.id,
    url: String(d.data().url),
    routeId: String(d.data().routeId),
    stopId: String(d.data().stopId),
  }));
}

export async function setPhotoStatus(id: string, status: 'approved' | 'rejected'): Promise<void> {
  await updateDoc(doc(db, 'photos', id), { status, decidedAt: serverTimestamp() });
}
