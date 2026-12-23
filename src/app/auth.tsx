import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, loadAuth } from '../lib/firebase';
import i18n from '../i18n';

type AuthValue = {
  user: User | null;
  isAdmin: boolean;
  blocked: boolean;
  ready: boolean;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthCtx = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;

    loadAuth()
      .then(({ mod, auth }) => {
        if (cancelled) return;
        mod.getRedirectResult(auth).catch(() => undefined);
        unsubscribe = mod.onAuthStateChanged(auth, async (u) => {
          setUser(u);
          if (!u) {
            setIsAdmin(false);
            setBlocked(false);
            setReady(true);
            return;
          }
          try {
            const uref = doc(db, 'users', u.uid);
            const snap = await getDoc(uref);
            if (!snap.exists()) {
              await setDoc(uref, { lang: i18n.language, blocked: false, createdAt: serverTimestamp() });
              setBlocked(false);
            } else {
              setBlocked(snap.data().blocked === true);
            }
            const adminSnap = await getDoc(doc(db, 'admins', u.uid));
            setIsAdmin(adminSnap.exists());
          } catch {
            setIsAdmin(false);
          }
          setReady(true);

          // Ask the server whether this email is an admin. Runs after the app is shown,
          // because a sleeping Render server can take a while to answer.
          const api = import.meta.env.VITE_API_BASE_URL;
          if (!api) {
            console.warn('Admin check skipped: VITE_API_BASE_URL is not set');
            return;
          }
          try {
            const res = await fetch(`${api.replace(/\/$/, '')}/api/admin/sync`, {
              method: 'POST',
              headers: { Authorization: `Bearer ${await u.getIdToken()}` },
            });
            if (!res.ok) console.warn('Admin check failed with status', res.status);
            if (res.ok && auth.currentUser?.uid === u.uid) setIsAdmin((await res.json()).isAdmin === true);
          } catch (e) {
            console.warn('Admin check could not reach the server', e);
          }
        });
      })
      .catch(() => setReady(true));

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  const value = useMemo<AuthValue>(
    () => ({
      user,
      isAdmin,
      blocked,
      ready,
      signIn: async () => {
        const { mod, auth } = await loadAuth();
        const provider = new mod.GoogleAuthProvider();
        try {
          await mod.signInWithPopup(auth, provider);
        } catch (e) {
          const code = (e as { code?: string }).code ?? '';
          if (code.includes('popup') || code.includes('operation-not-supported')) {
            await mod.signInWithRedirect(auth, provider);
          } else {
            throw e;
          }
        }
      },
      signOut: async () => {
        const { mod, auth } = await loadAuth();
        await mod.signOut(auth);
      },
    }),
    [user, isAdmin, blocked, ready],
  );

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function useAuth(): AuthValue {
  const v = useContext(AuthCtx);
  if (!v) throw new Error('useAuth must be used inside AuthProvider');
  return v;
}
