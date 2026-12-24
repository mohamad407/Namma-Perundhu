import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

export type Screen =
  | { name: 'home' }
  | { name: 'profile' }
  | { name: 'check' }
  | { name: 'add' }
  | { name: 'live'; bus?: string }
  | { name: 'bus'; routeId: string; tripId: string; stopId: string }
  | { name: 'guide' }
  | { name: 'photo'; routeId: string; stopId: string }
  | { name: 'admin' };

type NavValue = { screen: Screen; push: (s: Screen) => void; back: () => void };

const NavCtx = createContext<NavValue | null>(null);

/** Simple stack navigation. Every screen has an explicit Back button. */
export function NavProvider({ children }: { children: ReactNode }) {
  const [stack, setStack] = useState<Screen[]>([{ name: 'home' }]);
  const push = useCallback((s: Screen) => setStack((st) => [...st, s]), []);
  const back = useCallback(() => setStack((st) => (st.length > 1 ? st.slice(0, -1) : st)), []);
  const value = useMemo(() => ({ screen: stack[stack.length - 1], push, back }), [stack, push, back]);
  return <NavCtx.Provider value={value}>{children}</NavCtx.Provider>;
}

export function useNav(): NavValue {
  const v = useContext(NavCtx);
  if (!v) throw new Error('useNav must be used inside NavProvider');
  return v;
}
