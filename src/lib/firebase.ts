import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';

const env = import.meta.env;

export const app: FirebaseApp = getApps().length
  ? getApp()
  : initializeApp({
      apiKey: env.VITE_FIREBASE_API_KEY,
      authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: env.VITE_FIREBASE_PROJECT_ID,
      storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
      appId: env.VITE_FIREBASE_APP_ID,
    });

/**
 * App Check loads after first paint, so its code is not in the first download.
 * Firestore and Auth requests made before it finishes are still accepted in
 * enforcement-off mode; enforcement is turned on in the console after testing.
 */
const siteKey = env.VITE_APPCHECK_SITE_KEY;
if (siteKey) {
  const start = () =>
    import('firebase/app-check').then(({ initializeAppCheck, ReCaptchaV3Provider }) => {
      if (import.meta.env.DEV) {
        (globalThis as { FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean }).FIREBASE_APPCHECK_DEBUG_TOKEN = true;
      }
      initializeAppCheck(app, {
        provider: new ReCaptchaV3Provider(siteKey),
        isTokenAutoRefreshEnabled: true,
      });
    });
  if (typeof window !== 'undefined') window.addEventListener('load', () => void start(), { once: true });
}

/** Offline persistence keeps reads cheap and lets reports queue while the phone is offline. */
export const db: Firestore = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});

if (env.VITE_USE_EMULATOR === 'true') {
  connectFirestoreEmulator(db, 'localhost', 8080);
}

export function getFirebaseApp(): FirebaseApp {
  return app;
}

/**
 * Firebase Auth is loaded on demand. Reading public timings never needs it,
 * so it stays out of the first download.
 */
export async function loadAuth() {
  const mod = await import('firebase/auth');
  const auth = mod.getAuth(app);
  if (env.VITE_USE_EMULATOR === 'true') {
    mod.connectAuthEmulator(auth, 'http://localhost:9099', { disableWarnings: true });
  }
  return { mod, auth };
}
