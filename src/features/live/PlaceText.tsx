import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { langOf } from '../../i18n';
import type { Sighting } from '../../lib/live';

const TEXT = {
  en: { near: 'The bus was last reported near', going: 'Moving', ago: 'Minutes ago', unknown: 'Place name not available. See the map.', dirs: ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'] },
  ta: { near: 'பேருந்து கடைசியாக இருந்த இடம்', going: 'செல்லும் திசை:', ago: 'நிமிடங்களுக்கு முன்', unknown: 'இடத்தின் பெயர் கிடைக்கவில்லை. வரைபடத்தைப் பாருங்கள்.', dirs: ['வடக்கு', 'வடகிழக்கு', 'கிழக்கு', 'தென்கிழக்கு', 'தெற்கு', 'தென்மேற்கு', 'மேற்கு', 'வடமேற்கு'] },
  hi: { near: 'बस आख़िरी बार यहाँ के पास थी', going: 'दिशा:', ago: 'मिनट पहले', unknown: 'जगह का नाम नहीं मिला। नक्शा देखें।', dirs: ['उत्तर', 'उत्तर-पूर्व', 'पूर्व', 'दक्षिण-पूर्व', 'दक्षिण', 'दक्षिण-पश्चिम', 'पश्चिम', 'उत्तर-पश्चिम'] },
};
const cache = new Map<string, string>();

/** The newest shared position written as words, for people who do not read maps. */
export default function PlaceText({ points }: { points: Sighting[] }) {
  const { i18n } = useTranslation();
  const lang = langOf(i18n.language);
  const words = TEXT[lang as keyof typeof TEXT] ?? TEXT.en;
  const latest = [...points].sort((a, b) => b.reportedAt.getTime() - a.reportedAt.getTime())[0];
  // About 100 m steps, so the free OpenStreetMap lookup is not called for tiny movements.
  const spot = latest ? `${latest.lat.toFixed(3)},${latest.lng.toFixed(3)}` : '';
  const [place, setPlace] = useState<string | null>(null);
  const [dir, setDir] = useState<number | null>(null);
  const prev = useRef<Sighting | null>(null);

  useEffect(() => {
    if (!latest) return;
    const p = prev.current;
    if (p && p.id === latest.id) {
      const north = latest.lat - p.lat;
      const east = (latest.lng - p.lng) * Math.cos((latest.lat * Math.PI) / 180);
      if (Math.hypot(north, east) < 0.0004) return; // under about 40 m: keep the last direction
      setDir(Math.round((Math.atan2(east, north) * 4) / Math.PI + 8) % 8);
    } else setDir(null);
    prev.current = latest;
  }, [latest?.id, latest?.lat, latest?.lng]);

  useEffect(() => {
    if (!spot) return;
    const key = `${lang}:${spot}`;
    const known = cache.get(key);
    if (known !== undefined) return setPlace(known);
    let alive = true;
    const [lat, lon] = spot.split(',');
    fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=17&lat=${lat}&lon=${lon}&accept-language=${lang}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { address?: Record<string, string> }) => {
        const a = d.address ?? {};
        const name = [a.road, a.neighbourhood ?? a.suburb ?? a.village, a.city ?? a.town ?? a.county].filter(Boolean).join(', ');
        cache.set(key, name);
        if (alive) setPlace(name);
      })
      .catch(() => alive && setPlace(''));
    return () => {
      alive = false;
    };
  }, [spot, lang]);

  if (!latest) return null;
  const minutes = Math.max(0, Math.round((Date.now() - latest.reportedAt.getTime()) / 60_000));
  return (
    <div role="status" className="rounded-2xl bg-brand-800 p-4 text-white">
      <p>📍 {words.near}</p>
      <p className="text-2xl font-bold">{place === null ? '…' : place || words.unknown}</p>
      {dir !== null && <p className="text-lg">🧭 {words.going} {words.dirs[dir]}</p>}
      <p className="text-brand-100">{words.ago}: {minutes}</p>
      <p className="font-semibold">
        {points.length === 1
          ? lang === 'ta' ? '⚠ ஒரு பயணி மட்டும் — உறுதிப்படுத்தப்படவில்லை' : '⚠ Only 1 rider sharing: not confirmed'
          : `👥 ${points.length}`}
      </p>
    </div>
  );
}
