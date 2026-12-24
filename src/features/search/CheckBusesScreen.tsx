import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Empty, Notice } from '../../components/ui';
import { DataGate } from '../../components/DataGate';
import { useNav } from '../../app/nav';
import { pick, type Dataset } from '../../lib/derive';
import { normalizeText } from '../../lib/guide';
import { istNow } from '../../lib/time';
import { listActiveCommunityBuses, type CommunityBus } from '../../lib/community';
import { searchBuses, type SearchResult } from '../../lib/search';
import { withTimeout } from '../../lib/timeout';
import { langOf } from '../../i18n';

const LEFT = { en: 'Already left today', ta: 'இன்று புறப்பட்டுவிட்டது', hi: 'आज जा चुकी है' };

const TIMES = { en: 'Timetable', ta: 'நேர அட்டவணை', hi: 'समय-सारणी' };

export default function CheckBusesScreen() {
  const { t } = useTranslation();
  const { back } = useNav();
  return (
    <DataGate title={t('checkBuses')} onBack={back}>
      {(ds) => <CheckBusesForm ds={ds} />}
    </DataGate>
  );
}

function CheckBusesForm({ ds }: { ds: Dataset }) {
  const { t, i18n } = useTranslation();
  const { push } = useNav();
  const lang = langOf(i18n.language);
  const [fromText, setFromText] = useState('');
  const [toText, setToText] = useState('');
  const [community, setCommunity] = useState<CommunityBus[] | null>(null);
  const [communityFailed, setCommunityFailed] = useState(false);
  const [results, setResults] = useState<SearchResult[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    withTimeout(listActiveCommunityBuses(), 15_000)
      .then((c) => alive && setCommunity(c))
      .catch(() => alive && setCommunityFailed(true));
    return () => {
      alive = false;
    };
  }, []);


  const search = () => {
    setError('');
    const a = fromText.trim();
    const b = toText.trim();
    if (!a || !b) return setError(t('fieldRequired'));
    if (normalizeText(a) === normalizeText(b)) return setError(t('sameStops'));
    setResults(searchBuses(ds, community ?? [], a, b, istNow()));
  };


  return (
    <>
      <p className="text-lg">{t('checkBusesHint')}</p>

      <div className="grid gap-3">
        <label className="text-lg font-semibold" htmlFor="from-input">
          {t('currentPlace')}
        </label>
        <input
          id="from-input"
          value={fromText}
          onChange={(e) => setFromText(e.target.value)}
          className="min-h-[48px] w-full rounded-xl border-2 border-brand-700 bg-white px-3 text-lg"
        />
        <label className="text-lg font-semibold" htmlFor="to-input">
          {t('destinationPlace')}
        </label>
        <input
          id="to-input"
          value={toText}
          onChange={(e) => setToText(e.target.value)}
          className="min-h-[48px] w-full rounded-xl border-2 border-brand-700 bg-white px-3 text-lg"
        />
      </div>

      {error && <Notice tone="warn">{error}</Notice>}
      {communityFailed && <Notice tone="warn">{t('error')}</Notice>}

      <Button onClick={search} disabled={community === null && !communityFailed}>
        {community === null && !communityFailed ? t('searching') : t('searchBuses')}
      </Button>

      {results !== null &&
        (results.length === 0 ? (
          <Empty title={t('noResults')} hint={t('noResultsHint')} />
        ) : (
          <div className="grid gap-3">
            {results.map((r) =>
              r.kind === 'verified' ? (
                <div key={r.key} className="grid gap-2">
                <button
                  type="button"
                  onClick={() =>
                    r.busNumber
                      ? push({ name: 'live', bus: r.busNumber })
                      : push({ name: 'bus', routeId: r.routeId, tripId: r.tripId, stopId: r.fromStopId })
                  }
                  className="rounded-2xl border-2 border-brand-700 bg-white p-4 text-left"
                >
                  <ResultHead badge={t('badgeVerified')} tone="verified" />
                  <p className="text-2xl font-bold">{r.busNumber || pick(r.routeName, lang)}</p>
                  <p className="text-base">{pick(r.routeName, lang)}</p>
                  <p className="mt-2 text-3xl font-bold text-brand-700">{r.departure}</p>
                  {r.departed && <p className="font-semibold text-amber-800">{LEFT[lang as keyof typeof LEFT] ?? LEFT.en}</p>}
                  <p className="text-base text-slate-700">{t('arriveAt', { time: r.arriveAt })}</p>
                </button>
                {r.busNumber && (
                  <Button variant="secondary" onClick={() => push({ name: 'bus', routeId: r.routeId, tripId: r.tripId, stopId: r.fromStopId })}>
                    🕒 {TIMES[lang as keyof typeof TIMES] ?? TIMES.en}
                  </Button>
                )}
                </div>
              ) : (
                <div key={r.key} className="rounded-2xl border-2 border-dashed border-slate-500 bg-white p-4">
                  <ResultHead badge={t('badgeCommunity')} tone="community" />
                  <p className="text-2xl font-bold">{r.busNumber}</p>
                  <p className="text-base">{r.busName}</p>
                  <p className="mt-2 text-3xl font-bold text-brand-700">{r.departure}</p>
                  {r.departed && <p className="font-semibold text-amber-800">{LEFT[lang as keyof typeof LEFT] ?? LEFT.en}</p>}
                  <p className="text-base text-slate-700">
                    {r.fromText} → {r.toText}
                  </p>
                  {r.photoUrl && <img src={r.photoUrl} alt="" loading="lazy" className="mt-3 w-full rounded-xl" />}
                  <Button variant="secondary" className="mt-3" onClick={() => push({ name: 'live', bus: r.busNumber })}>
                    📍 {t('liveBus')}
                  </Button>
                </div>
              ),
            )}
          </div>
        ))}
    </>
  );
}

function ResultHead({ badge, tone }: { badge: string; tone: 'verified' | 'community' }) {
  return (
    <span
      className={`mb-2 inline-block rounded-full px-3 py-1 text-sm font-bold ${
        tone === 'verified' ? 'bg-brand-100 text-brand-900' : 'bg-amber-100 text-amber-900'
      }`}
    >
      {badge}
    </span>
  );
}
