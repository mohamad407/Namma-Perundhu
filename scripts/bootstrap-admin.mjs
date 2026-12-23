// Run ONCE per admin. Grants admin rights by creating admins/{uid}.
// Requires Application Default Credentials:
//   gcloud auth application-default login
// Usage:
//   node scripts/bootstrap-admin.mjs <FIREBASE_UID> <PROJECT_ID>
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

const [uid, projectId] = process.argv.slice(2);
if (!uid || !projectId) {
  console.error('Usage: node scripts/bootstrap-admin.mjs <FIREBASE_UID> <PROJECT_ID>');
  process.exit(1);
}

initializeApp({ credential: applicationDefault(), projectId });
await getFirestore().doc(`admins/${uid}`).set(
  { createdAt: FieldValue.serverTimestamp(), addedBy: 'bootstrap-script' },
  { merge: true },
);
console.log(`Admin granted to ${uid} in project ${projectId}.`);
