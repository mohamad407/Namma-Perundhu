import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { loadDataset } from '../lib/data';
import { withTimeout } from '../lib/timeout';

/** Without a connection and cached data, the load would otherwise wait forever. */
const LOAD_TIMEOUT_MS = 15_000;
import type { Dataset } from '../lib/derive';

type DataState = {
  status: 'loading' | 'ready' | 'error';
  data: Dataset | null;
  reload: () => void;
  /** False when the build has no Firebase project configured. */
  configured: boolean;
};

const configured = Boolean(import.meta.env.VITE_FIREBASE_PROJECT_ID);

const DataCtx = createContext<DataState | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<DataState['status']>('loading');
  const [data, setData] = useState<Dataset | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    if (!configured) {
      setStatus('error');
      return;
    }
    setStatus('loading');
    withTimeout(loadDataset(), LOAD_TIMEOUT_MS)
      .then((d) => {
        if (alive) {
          setData(d);
          setStatus('ready');
        }
      })
      .catch(() => {
        if (alive) setStatus('error');
      });
    return () => {
      alive = false;
    };
  }, [tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  const value = useMemo(() => ({ status, data, reload, configured }), [status, data, reload]);
  return <DataCtx.Provider value={value}>{children}</DataCtx.Provider>;
}

export function useData(): DataState {
  const v = useContext(DataCtx);
  if (!v) throw new Error('useData must be used inside DataProvider');
  return v;
}
