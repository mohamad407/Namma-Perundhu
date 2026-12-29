import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Empty, Notice } from '../../components/ui';
import { DataGate } from '../../components/DataGate';
import { useNav } from '../../app/nav';
import { pick, type Dataset } from '../../lib/derive';
import { normalizeText } from '../../lib/guide';
import { istNow, to12 } from '../../lib/time';
import { listActiveCommunityBuses, type CommunityBus } from '../../lib/community';
import { searchBuses, type SearchResult } from '../../lib/search';
import { withTimeout } from '../../lib/timeout';
import { langOf } from '../../i18n';

import ResultActions from './ResultActions';
import DistrictPicker from '../../components/DistrictPicker';
import { useDistrict } from '../../lib/district';

const shareText = (no: string, time: string, from: string, to: string) => `🚌 ${no} · ${to12(time)}\n${from} → ${to}`;
const FAV = 'np-favourites';
const loadFavs = (): [string, string][] => {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(FAV) ?? '[]');
    return Array.isArray(v) ? (v as [string, string][]) : [];
  } catch {
    return [];
  }
};

const LEFT = { en: 'Already left today', ta: 'இன்று புறப்பட்டுவிட்டது', hi: 'आज जा चुकी है' };

const UI = {
  en: { swap: 'Swap', recent: 'Recent searches', found: 'Buses found' },
  ta: { swap: 'இடம் மாற்று', recent: 'சமீபத்திய தேடல்கள்', found: 'கிடைத்த பேருந்துகள்' },
  hi: { swap: 'अदला-बदली', recent: 'हाल की खोज', found: 'मिली बसें' },
};
const RECENT = 'np-recent';
const loadRecent = (): [string, string][] => {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(RECENT) ?? '[]');
    return Array.isArray(v) ? (v as [string, string][]).slice(0, 4) : [];
  } catch {
    return [];
  }
};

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
  const ui = UI[lang as keyof typeof UI] ?? UI.en;
  const [district, setDistrict] = useDistrict();
  const [limit, setLimit] = useState(10);
  const [only, setOnly] = useState('');
  const [favs, setFavs] = useState(loadFavs);
  const [recent, setRecent] = useState(loadRecent);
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


  const search = (from = fromText, to = toText) => {
    if (community === null && !communityFailed) return;
    setError('');
    setLimit(10);
    setOnly('');
    const a = from.trim();
    const b = to.trim();
    if (!a || !b) return setError(t('fieldRequired'));
    if (normalizeText(a) === normalizeText(b)) return setError(t('sameStops'));
    // Buses saved before districts existed, and the current timetable, belong to Vellore.
    const local = (community ?? []).filter((c) => (c.district ?? 'Vellore') === district);
    const found = searchBuses(ds, local, a, b, istNow());
    setResults(district === 'Vellore' ? found : found.filter((r) => r.kind === 'community'));
    const next: [string, string][] = [[a, b], ...recent.filter(([x, y]) => x !== a || y !== b)].slice(0, 4) as [string, string][];
    setRecent(next);
    try {
      localStorage.setItem(RECENT, JSON.stringify(next));
    } catch {
      /* private mode: recent searches last only while the page is open */
    }
    (document.activeElement as HTMLElement | null)?.blur(); // close the phone keyboard
    setTimeout(() => document.getElementById('results')?.scrollIntoView({ behavior: 'smooth' }), 50);
  };


  const isFav = favs.some(([a, b]) => a === fromText.trim() && b === toText.trim());
  const toggleFav = () => {
    const a = fromText.trim();
    const b = toText.trim();
    const next: [string, string][] = isFav ? favs.filter(([x, y]) => x !== a || y !== b) : [[a, b], ...favs].slice(0, 6) as [string, string][];
    setFavs(next);
    try {
      localStorage.setItem(FAV, JSON.stringify(next));
    } catch {
      /* private mode: kept while the page is open */
    }
  };
  const q = only.trim().toLowerCase();
  const matched = (results ?? []).filter((r) => r.busNumber.toLowerCase().includes(q));

  return (
    <>
      <p className="text-lg">{t('checkBusesHint')}</p>

      <form
        className="grid gap-3 rounded-2xl bg-brand-50 p-4"
        onSubmit={(e) => {
          e.preventDefault();
          search();
        }}
      >
        <DistrictPicker
          value={district}
          onChange={(name) => {
            setDistrict(name);
            setResults(null);
          }}
        />
        <label className="font-semibold" htmlFor="from-input">{t('currentPlace')}</label>
        <input id="from-input" value={fromText} onChange={(e) => setFromText(e.target.value)} enterKeyHint="next" className="min-h-[52px] w-full rounded-xl border border-brand-300 bg-white px-4 text-lg focus:border-brand-700" />
        <button
          type="button"
          onClick={() => {
            setFromText(toText);
            setToText(fromText);
            setResults(null);
          }}
          className="min-h-[44px] justify-self-end rounded-full border border-brand-300 bg-white px-4 font-semibold text-brand-800"
        >
          ⇅ {ui.swap}
        </button>
        <label className="font-semibold" htmlFor="to-input">{t('destinationPlace')}</label>
        <input id="to-input" value={toText} onChange={(e) => setToText(e.target.value)} enterKeyHint="search" className="min-h-[52px] w-full rounded-xl border border-brand-300 bg-white px-4 text-lg focus:border-brand-700" />
        {error && <Notice tone="warn">{error}</Notice>}
        {communityFailed && <Notice tone="warn">{t('error')}</Notice>}
        <button type="submit" disabled={community === null && !communityFailed} className="min-h-[52px] rounded-xl bg-brand-700 text-lg font-semibold text-white disabled:opacity-60">
          {community === null && !communityFailed ? t('searching') : t('searchBuses')}
        </button>
      </form>

      {fromText.trim() && toText.trim() && (
        <button type="button" aria-pressed={isFav} onClick={toggleFav} className="min-h-[48px] rounded-xl border border-brand-300 bg-white font-semibold text-brand-800">
          {isFav ? '★' : '☆'} {lang === 'ta' ? 'விருப்ப வழித்தடம்' : 'Favourite route'}
        </button>
      )}
      {favs.length > 0 && results === null && (
        <div className="grid gap-2">
          {favs.map(([a, b]) => (
            <button
              key={`${a}|${b}`}
              type="button"
              onClick={() => {
                setFromText(a);
                setToText(b);
                search(a, b);
              }}
              className="min-h-[52px] rounded-xl bg-brand-700 px-4 text-left font-semibold text-white"
            >
              ★ {a} → {b}
            </button>
          ))}
        </div>
      )}
      {recent.length > 0 && results === null && (
        <div className="grid gap-2">
          <p className="font-semibold text-slate-700">{ui.recent}</p>
          {recent.map(([a, b]) => (
            <button
              key={`${a}|${b}`}
              type="button"
              onClick={() => {
                setFromText(a);
                setToText(b);
                search(a, b);
              }}
              className="min-h-[48px] rounded-xl border border-brand-200 bg-white px-4 text-left"
            >
              {a} → {b}
            </button>
          ))}
        </div>
      )}

      {results !== null &&
        (results.length === 0 ? (
          <Empty title={t('noResults')} hint={t('noResultsHint')} />
        ) : (
          <div id="results" className="grid scroll-mt-24 gap-3">
            <p className="font-semibold text-slate-700">
              {ui.found}: {results.length}
            </p>
            {results.length > 10 && (
              <input
                type="search"
                value={only}
                onChange={(e) => {
                  setOnly(e.target.value);
                  setLimit(10);
                }}
                placeholder={`🔎 ${t('busNumber')}`}
                aria-label={t('busNumber')}
                className="min-h-[48px] w-full rounded-xl border border-brand-300 px-4"
              />
            )}
            {matched.slice(0, limit).map((r) =>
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
                  <p className="mt-2 text-3xl font-bold text-brand-700">{to12(r.departure)}</p>
                  {r.departed && <p className="font-semibold text-amber-800">{LEFT[lang as keyof typeof LEFT] ?? LEFT.en}</p>}
                  <p className="text-base text-slate-700">{t('arriveAt', { time: to12(r.arriveAt) })}</p>
                </button>
                {r.busNumber && (
                  <Button variant="secondary" onClick={() => push({ name: 'bus', routeId: r.routeId, tripId: r.tripId, stopId: r.fromStopId })}>
                    🕒 {TIMES[lang as keyof typeof TIMES] ?? TIMES.en}
                  </Button>
                )}
                  <ResultActions message={shareText(r.busNumber, r.departure, fromText, toText)} />
                </div>
              ) : (
                <div key={r.key} className="rounded-2xl border-2 border-dashed border-slate-500 bg-white p-4">
                  <ResultHead badge={t('badgeCommunity')} tone="community" />
                  <p className="text-2xl font-bold">{r.busNumber}</p>
                  <p className="text-base">{r.busName}</p>
                  <p className="mt-2 text-3xl font-bold text-brand-700">{to12(r.departure)}</p>
                  {r.departed && <p className="font-semibold text-amber-800">{LEFT[lang as keyof typeof LEFT] ?? LEFT.en}</p>}
                  <p className="text-base text-slate-700">
                    {r.fromText} → {r.toText}
                  </p>
                  {r.photoUrl && <img src={r.photoUrl} alt="" loading="lazy" className="mt-3 w-full rounded-xl" />}
                  <Button variant="secondary" className="mt-3" onClick={() => push({ name: 'live', bus: r.busNumber })}>
                    📍 {t('liveBus')}
                  </Button>
                  <ResultActions busId={r.key.slice(2)} message={shareText(r.busNumber, r.departure, r.fromText, r.toText)} />
                </div>
              ),
            )}
            {matched.length > limit && (
              <Button variant="secondary" onClick={() => setLimit(limit + 10)}>
                + {Math.min(10, matched.length - limit)} ({limit}/{matched.length})
              </Button>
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
