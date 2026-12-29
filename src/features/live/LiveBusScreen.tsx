import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type * as LeafletNs from 'leaflet';
import { districtCentre } from '../../lib/district';
import { snapToRoad } from '../../lib/snap';
import PlaceText from './PlaceText';
import { Button, Notice, Screen } from '../../components/ui';
import { useAuth } from '../../app/auth';
import { useNav } from '../../app/nav';
import {
  SIGHTING_MIN_INTERVAL_MS,
  listSightings,
  normalizeBusNumber,
  startSighting,
  stopSighting,
  updateSighting,
  type Sighting,
} from '../../lib/live';

const POLL_MS = 20_000;

/**
 * Passengers who choose to share their position while on a bus. These are NOT the bus's GPS.
 * Each position expires after 15 minutes. Sharing stops when the user taps stop or leaves the screen.
 */
export default function LiveBusScreen() {
  const { t } = useTranslation();
  const { back, screen } = useNav();
  const { user, signIn } = useAuth();
  const [bus, setBus] = useState(screen.name === 'live' ? (screen.bus ?? '') : '');
  const [consent, setConsent] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [sharingBus, setSharingBus] = useState('');
  const [points, setPoints] = useState<Sighting[]>([]);
  const [msg, setMsg] = useState<'needConsent' | 'needBus' | 'noPermission' | 'sharing' | null>(null);

  const idRef = useRef<string | null>(null);
  const watchRef = useRef<number | null>(null);
  const lastWriteRef = useRef(0);

  const stop = () => {
    if (watchRef.current !== null) navigator.geolocation.clearWatch(watchRef.current);
    watchRef.current = null;
    const id = idRef.current;
    idRef.current = null;
    setSharing(false);
    setMsg(null);
    if (id) void stopSighting(id).catch(() => undefined);
  };

  const start = () => {
    setMsg(null);
    const number = normalizeBusNumber(bus);
    if (!number) return setMsg('needBus');
    if (!consent) return setMsg('needConsent');
    if (!user || !navigator.geolocation) return setMsg('noPermission');
    setSharingBus(number);
    setSharing(true);
    setMsg('sharing');
    const uid = user.uid;
    watchRef.current = navigator.geolocation.watchPosition(
      async (pos) => {
        const fix = { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy };
        const now = Date.now();
        try {
          if (idRef.current === null) {
            idRef.current = await startSighting(uid, number, fix);
            lastWriteRef.current = now;
          } else if (now - lastWriteRef.current >= SIGHTING_MIN_INTERVAL_MS) {
            await updateSighting(idRef.current, fix);
            lastWriteRef.current = now;
          }
        } catch {
          /* a failed write is retried on the next fix */
        }
      },
      () => {
        stop();
        setMsg('noPermission');
      },
      { enableHighAccuracy: true, maximumAge: 10_000, timeout: 20_000 },
    );
  };

  // Leaving the screen always stops sharing.
  useEffect(() => {
    return () => {
      if (watchRef.current !== null) navigator.geolocation.clearWatch(watchRef.current);
      const id = idRef.current;
      if (id) void stopSighting(id).catch(() => undefined);
    };
  }, []);

  // Positions for the bus being viewed, refreshed on an interval (not a live listener, to save reads).
  const viewing = normalizeBusNumber(bus);
  useEffect(() => {
    if (!viewing || !user) {
      setPoints([]);
      return;
    }
    let alive = true;
    const load = () =>
      listSightings(viewing)
        .then((p) => alive && setPoints(p))
        .catch(() => alive && setPoints([]));
    void load();
    const id = window.setInterval(load, POLL_MS);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [viewing, user]);

  if (!user) {
    return (
      <Screen title={t('liveBus')} onBack={back}>
        <Notice>{t('signInTitle')}</Notice>
        <Button onClick={() => void signIn()}>{t('signIn')}</Button>
      </Screen>
    );
  }

  const newest = points.reduce<Sighting | null>((a, p) => (!a || p.reportedAt > a.reportedAt ? p : a), null);
  const minsAgo = newest ? Math.max(0, Math.round((Date.now() - newest.reportedAt.getTime()) / 60000)) : 0;

  return (
    <Screen title={t('liveBus')} onBack={back}>
      <p className="text-lg">{t('liveHint')}</p>

      <div>
        <label htmlFor="live-bus" className="block text-lg font-semibold">
          {t('busNumber')}
        </label>
        <input
          id="live-bus"
          value={bus}
          disabled={sharing}
          onChange={(e) => setBus(e.target.value)}
          className="mt-1 min-h-[48px] w-full rounded-xl border-2 border-brand-700 bg-white px-3 text-lg disabled:opacity-60"
        />
      </div>

      <div className="rounded-2xl bg-white p-4 shadow-sm">
        {viewing === '' ? null : points.length === 0 ? (
          <p className="text-lg">{t('liveNone')}</p>
        ) : (
          <>
            <p className="text-lg font-semibold">{t('liveCount', { count: points.length })}</p>
            <p className="text-base text-slate-700">{t('liveSeen', { mins: minsAgo })}</p>
          </>
        )}
        <p className="mt-2 text-sm text-slate-700">{t('liveMapNote')}</p>
      </div>

      <PlaceText points={points} />
      <LiveMap points={points} />

      <label className="flex min-h-[48px] items-start gap-3 text-base">
        <input
          type="checkbox"
          checked={consent}
          disabled={sharing}
          onChange={(e) => setConsent(e.target.checked)}
          className="mt-1 h-6 w-6"
        />
        <span>{t('liveConsent')}</span>
      </label>

      {sharing ? (
        <Button variant="secondary" onClick={stop}>
          {t('liveStop')}
        </Button>
      ) : (
        <Button variant="accent" onClick={start}>
          {t('liveStart')}
        </Button>
      )}

      {msg === 'needBus' && <Notice tone="warn">{t('liveNeedBus')}</Notice>}
      {msg === 'needConsent' && <Notice tone="warn">{t('liveNeedConsent')}</Notice>}
      {msg === 'noPermission' && <Notice tone="warn">{t('liveNoPermission')}</Notice>}
      {msg === 'sharing' && <Notice>{t('liveSharing', { bus: sharingBus })}</Notice>}

    </Screen>
  );
}

/** Leaflet and its styles load only when this screen opens. */
function LiveMap({ points }: { points: Sighting[] }) {
  const { t } = useTranslation();
  const hostRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletNs.Map | null>(null);
  const layerRef = useRef<LeafletNs.LayerGroup | null>(null);
  const markers = useRef(new Map<string, LeafletNs.Marker>());
  const centred = useRef(false);
  const LRef = useRef<typeof LeafletNs | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const L = await import('leaflet');
        await import('leaflet/dist/leaflet.css');
        if (cancelled || !hostRef.current) return;
        LRef.current = L;
        const map = L.map(hostRef.current).setView(districtCentre(), 14);
        L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
          maxZoom: 19,
          attribution: '© OpenStreetMap contributors © CARTO',
        }).addTo(map);
        mapRef.current = map;
        // No gliding while zooming, or markers would trail behind the map.
        map.on('zoomstart', () => hostRef.current?.classList.remove('glide'));
        map.on('zoomend', () => setTimeout(() => hostRef.current?.classList.add('glide'), 50));
        hostRef.current.classList.add('glide');
        layerRef.current = L.layerGroup().addTo(map);
        setReady(true);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      layerRef.current = null;
      markers.current.clear();
      centred.current = false;
    };
  }, []);

  useEffect(() => {
    const L = LRef.current;
    const layer = layerRef.current;
    if (!ready || !L || !layer) return;
    let alive = true;
    const seen = new Set(points.map((p) => p.id));
    markers.current.forEach((m, id) => {
      if (!seen.has(id)) {
        layer.removeLayer(m);
        markers.current.delete(id);
      }
    });
    void Promise.all(points.map(async (p) => ({ p, at: await snapToRoad(p.lat, p.lng) }))).then((list) => {
      if (!alive) return;
      for (const { p, at } of list) {
        // Text nodes, not HTML: nothing typed by users is ever parsed.
        const label = document.createElement('span');
        label.textContent = t('liveSeen', { mins: Math.round((Date.now() - p.reportedAt.getTime()) / 60000) });
        let m = markers.current.get(p.id);
        if (m) m.setLatLng(at);
        else {
          m = L.marker(at, { icon: L.divIcon({ className: 'bus-pin', html: '🚌', iconSize: [40, 40] }) }).addTo(layer);
          m.bindPopup(label);
          markers.current.set(p.id, m);
        }
        m.setPopupContent(label);
      }
      const map = mapRef.current;
      const first = list[0];
      if (!map || !first) return;
      if (!centred.current) map.setView(first.at, 16);
      else if (!map.getBounds().contains(first.at)) map.panTo(first.at);
      centred.current = true;
    });
    return () => {
      alive = false;
    };
  }, [points, ready, t]);

  if (failed) return <Notice tone="warn">{t('error')}</Notice>;
  return <div ref={hostRef} className="h-72 w-full overflow-hidden rounded-2xl border-2 border-brand-700" aria-label={t('liveBus')} />;
}
