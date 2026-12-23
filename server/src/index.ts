import { cert, initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { createApp } from './app.js';
import { loadConfig } from './config.js';

const config = loadConfig();

// Service account JSON comes from a host secret (Render environment), never from the repository.
const saJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
if (getApps().length === 0) {
  initializeApp(saJson ? { credential: cert(JSON.parse(saJson)) } : undefined);
}

const app = createApp({
  cloud: config.cloud,
  allowedOrigins: config.allowedOrigins,
  verifyToken: async (idToken) => {
    const decoded = await getAuth().verifyIdToken(idToken, true);
    return { uid: decoded.uid, email: decoded.email, emailVerified: decoded.email_verified };
  },
  adminEmails: config.adminEmails,
  syncAdmin: async (uid, listed) => {
    const ref = getFirestore().doc(`admins/${uid}`);
    if (listed) {
      const snap = await ref.get();
      if (!snap.exists) await ref.set({ addedBy: 'env', createdAt: new Date() });
      return true;
    }
    const snap = await ref.get();
    // Removing an email from ADMIN_EMAILS revokes only the rights this server granted.
    if (snap.data()?.addedBy === 'env') {
      await ref.delete();
      return false;
    }
    return snap.exists;
  },
  isBlocked: async (uid) => {
    const snap = await getFirestore().doc(`users/${uid}`).get();
    return snap.data()?.blocked === true;
  },
});

app.listen(config.port, () => {
  console.log(`namma-perundhu API listening on ${config.port}`);
});
