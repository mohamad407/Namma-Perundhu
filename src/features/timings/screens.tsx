import AddBanner from '../../components/AddBanner';
import BusRoad from '../../components/BusRoad';
import { useTranslation } from 'react-i18next';
import { Button, Empty, Notice, Screen } from '../../components/ui';
import { DataGate } from '../../components/DataGate';
import { useOnline } from '../../components/useOnline';
import { useNav } from '../../app/nav';
import { useAuth } from '../../app/auth';
import { findRoute, pick, scheduleFor } from '../../lib/derive';
import { formatIST, istNow } from '../../lib/time';
import { langOf } from '../../i18n';
import { ReportButton } from '../report/ReportButton';
import { ApprovedPhotos } from '../photos/ApprovedPhotos';
import { PHOTO_UPLOAD_ENABLED } from '../../lib/photos';

/** Main page after sign-in: the two passenger options, then the other tools. */
export function HomeScreen() {
  const { t } = useTranslation();
  const { push } = useNav();
  const { user, isAdmin } = useAuth();
  const online = useOnline();

  return (
    <Screen title={t('appName')}>
      {!online && <Notice tone="warn">{t('offline')}</Notice>}
      {user?.displayName && <p className="text-2xl font-bold text-brand-900">{user.displayName}</p>}
      <AddBanner onAdd={() => push({ name: 'add' })} />
      <BusRoad />
      <div className="rise grid gap-4 pb-20">
        <Button onClick={() => push({ name: 'check' })} className="py-5">
          <span aria-hidden="true">🔎</span>
          <span>
            <span className="block text-xl">{t('checkBuses')}</span>
            <span className="block text-base font-normal opacity-90">{t('checkBusesHint')}</span>
          </span>
        </Button>
        <Button variant="secondary" onClick={() => push({ name: 'add' })} className="py-5">
          <span aria-hidden="true">➕</span>
          <span>
            <span className="block text-xl">{t('addBus')}</span>
            <span className="block text-base font-normal text-slate-700">{t('addBusHint')}</span>
          </span>
        </Button>
        <Button variant="secondary" onClick={() => push({ name: 'live' })} className="py-5">
          <span aria-hidden="true">📍</span>
          <span>
            <span className="block text-xl">{t('liveBus')}</span>
            <span className="block text-base font-normal text-slate-700">{t('liveHint')}</span>
          </span>
        </Button>
        {isAdmin && (
          <Button variant="secondary" onClick={() => push({ name: 'admin' })}>
            <span aria-hidden="true">⚙</span> {t('admin')}
          </Button>
        )}
      </div>
      {!PHOTO_UPLOAD_ENABLED && <p className="text-sm text-slate-600">{t('photoUnavailable')}</p>}
    </Screen>
  );
}

export function BusDetailScreen({ routeId, tripId, stopId }: { routeId: string; tripId: string; stopId: string }) {
  const { t, i18n } = useTranslation();
  const { push, back } = useNav();
  const lang = langOf(i18n.language);
  return (
    <DataGate title={t('busDetail')} onBack={back}>
      {(ds) => {
        const route = findRoute(ds, routeId);
        const d = scheduleFor(ds, routeId, tripId, stopId, istNow());
        if (!route || !d) return <Empty title={t('noRunToday')} hint={t('noJourneyHint')} />;
        const updated = ds.latest[routeId]?.updatedAt as { toDate?: () => Date } | undefined;
        const updatedDate = updated && typeof updated.toDate === 'function' ? updated.toDate() : null;
        return (
          <>
            <div className="rounded-2xl bg-white p-4 shadow-sm">
              <p className="text-lg font-bold">
                {route.busNumber ? `${route.busNumber} · ` : ''}
                {pick(route.name, lang)}
              </p>
              <p className="text-base">{t('fromTo', { from: pick(route.from, lang), to: pick(route.to, lang) })}</p>
              <p className="mt-2 text-base text-slate-700">{pick(d.stopName, lang)}</p>
              <p className="mt-3 text-4xl font-bold text-brand-700">{d.display}</p>
              {d.estimated ? (
                <div className="mt-2 space-y-1 text-base">
                  <p>{t('estimate', { count: d.reportCount })}</p>
                  <p className="text-slate-700">
                    {updatedDate ? t('lastUpdated', { when: formatIST(updatedDate, lang) }) : t('noEstimate')}
                  </p>
                  <p className="text-slate-700">
                    {t('scheduled')}: {d.scheduled}
                  </p>
                </div>
              ) : (
                <p className="mt-2 text-base text-slate-700">{t('scheduled')}</p>
              )}
              <p className="mt-3 text-base font-semibold text-slate-800">{t('verifiedNote')}</p>
            </div>
            <ReportButton routeId={routeId} tripId={tripId} stopId={stopId} />
            <ApprovedPhotos routeId={routeId} stopId={stopId} />
            <Button variant="secondary" onClick={() => push({ name: 'photo', routeId, stopId })}>
              📷 {t('addPhoto')}
            </Button>
          </>
        );
      }}
    </DataGate>
  );
}
