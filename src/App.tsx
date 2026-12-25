import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AuthProvider, useAuth } from './app/auth';
import { DataProvider } from './app/data';
import { NavProvider, useNav } from './app/nav';
import { BusDetailScreen, HomeScreen } from './features/timings/screens';
import FloatingGuide from './features/guide/FloatingGuide';
import BottomNav from './components/BottomNav';
import BusLoader from './components/BusLoader';
import ProfileScreen from './features/profile/ProfileScreen';
import RulesScreen, { rulesAccepted } from './features/rules/RulesScreen';
import SignInScreen from './features/auth/SignInScreen';

// Heavier features load only when opened.
const BusScene = lazy(() => import('./scene/BusScene'));
const GuideScreen = lazy(() => import('./features/guide/GuideScreen'));
const PhotoScreen = lazy(() => import('./features/photos/PhotoScreen'));
const AdminScreen = lazy(() => import('./features/admin/AdminScreen'));
const LiveBusScreen = lazy(() => import('./features/live/LiveBusScreen'));
const CheckBusesScreen = lazy(() => import('./features/search/CheckBusesScreen'));
const AddBusScreen = lazy(() => import('./features/add/AddBusScreen'));

// Phones skip the 3D scene completely: not downloaded, not drawn.
const phone = window.matchMedia('(max-width: 800px), (pointer: coarse)').matches;

export default function App() {
  return (
    <AuthProvider>
      <DataProvider>
        <NavProvider>
          {!phone && (
            <Suspense fallback={null}>
              <BusScene />
            </Suspense>
          )}
          <Shell />
        </NavProvider>
      </DataProvider>
    </AuthProvider>
  );
}

/** Nothing is reachable before sign-in. */
function Shell() {
  const { ready, user } = useAuth();
  const { t } = useTranslation();
  const [agreed, setAgreed] = useState(rulesAccepted);
  if (!ready) return <BusLoader label={t('loading')} />;
  if (!user) return <SignInScreen />;
  if (!agreed) return <RulesScreen onDone={() => setAgreed(true)} />;
  return <SignedInShell />;
}

function SignedInShell() {
  const { screen } = useNav();
  const { t } = useTranslation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [screen]);

  let view: ReactNode = null;
  switch (screen.name) {
    case 'home':
      view = <HomeScreen />;
      break;
    case 'profile':
      view = <ProfileScreen />;
      break;
    case 'check':
      view = <CheckBusesScreen />;
      break;
    case 'add':
      view = <AddBusScreen />;
      break;
    case 'live':
      view = <LiveBusScreen />;
      break;
    case 'bus':
      view = <BusDetailScreen routeId={screen.routeId} tripId={screen.tripId} stopId={screen.stopId} />;
      break;
    case 'guide':
      view = <GuideScreen />;
      break;
    case 'photo':
      view = <PhotoScreen routeId={screen.routeId} stopId={screen.stopId} />;
      break;
    case 'admin':
      view = <AdminScreen />;
      break;
  }

  return (
    <>
      <Suspense fallback={<BusLoader label={t('loading')} />}>{view}</Suspense>
      {screen.name === 'home' && <FloatingGuide />}
      <BottomNav />
    </>
  );
}
