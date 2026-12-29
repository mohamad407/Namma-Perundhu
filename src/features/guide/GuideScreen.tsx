import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DataGate } from '../../components/DataGate';
import { listActiveCommunityBuses, type CommunityBus } from '../../lib/community';
import { useDistrict } from '../../lib/district';
import { searchBuses } from '../../lib/search';
import { useNav } from '../../app/nav';
import type { Dataset } from '../../lib/derive';
import { departuresFor, pick, stopIndex } from '../../lib/derive';
import { buildAiContext, matchByName, normalizeText } from '../../lib/guide';
import { askGuideAI } from '../../lib/ai';
import { listen, speak } from '../../lib/speech';
import { istNow, to12 } from '../../lib/time';
import { LANG_NAME, LANG_TAG, langOf } from '../../i18n';

type Msg = { id: number; from: 'bot' | 'me'; text: string };

const SAY = {
  en: { hello: 'Vanakkam! Ask me like “Bus stand to Railway station”, or just type a place.', empty: 'No buses have been added for this district yet. Know one? Please add it.', none: 'No buses found from', found: 'Buses I found:', rider: 'rider added', left: 'left today', unsure: 'I could not find that. Try a place name, such as “Bus stand to Railway station”.', thinking: 'Checking…' },
  ta: { hello: 'வணக்கம்! “Bus stand to Railway station” என்று கேளுங்கள், அல்லது ஓர் இடத்தின் பெயரைத் தட்டச்சு செய்யுங்கள்.', empty: 'இந்த மாவட்டத்தில் இன்னும் பேருந்துகள் சேர்க்கப்படவில்லை. உங்களுக்குத் தெரிந்தால் சேருங்கள்.', none: 'பேருந்துகள் கிடைக்கவில்லை:', found: 'கிடைத்த பேருந்துகள்:', rider: 'பயணி சேர்த்தது', left: 'இன்று சென்றுவிட்டது', unsure: 'கண்டுபிடிக்க முடியவில்லை. இடத்தின் பெயரைத் தட்டச்சு செய்யுங்கள்.', thinking: 'பார்க்கிறேன்…' },
  hi: { hello: 'नमस्ते! “Bus stand to Railway station” पूछें, या किसी जगह का नाम लिखें।', empty: 'इस ज़िले में अभी कोई बस नहीं जोड़ी गई है।', none: 'कोई बस नहीं मिली:', found: 'मिली बसें:', rider: 'यात्री द्वारा', left: 'जा चुकी', unsure: 'नहीं मिला। जगह का नाम लिखें।', thinking: 'देख रहा हूँ…' },
};

/** Vazhikaatti: one question at a time, uses only app data, falls back to buttons. */
export default function GuideScreen() {
  const { t } = useTranslation();
  const { back } = useNav();
  return (
    <DataGate title={t('askGuide')} onBack={back}>
      {(ds) => <GuideChat ds={ds} />}
    </DataGate>
  );
}

export function GuideChat({ ds }: { ds: Dataset }) {
  const { t, i18n } = useTranslation();
  const { push } = useNav();
  const [district] = useDistrict();
  const lang = langOf(i18n.language);
  const words = SAY[lang as keyof typeof SAY] ?? SAY.en;
  const stops = useMemo(() => stopIndex(ds.routes), [ds]);
  const [riders, setRiders] = useState<CommunityBus[]>([]);
  const [msgs, setMsgs] = useState<Msg[]>(() => [{ id: 0, from: 'bot', text: words.hello }]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const nextId = useRef(1);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listActiveCommunityBuses()
      .then((all) => setRiders(all.filter((b) => (b.district ?? 'Vellore') === district)))
      .catch(() => setRiders([]));
  }, [district]);
  useEffect(() => end.current?.scrollIntoView({ block: 'nearest' }), [msgs, busy]);

  const say = (from: 'bot' | 'me', s: string) => setMsgs((m) => [...m, { id: nextId.current++, from, text: s }]);
  const line = (no: string, time: string, from: string, to: string, extra: string) => `🚌 ${no} · ${to12(time)}\n${from} → ${to}${extra}`;

  /** Answers from saved buses first; returns null when the question needs the AI. */
  const local = (q: string): string | null => {
    const n = q.toLowerCase();
    if (/^(hi|hello|hey|vanakkam|வணக்கம்|नमस्ते)$/.test(normalizeText(q))) return words.hello;
    const timetable = district === 'Vellore';
    const places = [...new Set(riders.flatMap((b) => [b.fromText, b.toText]))]
      .filter((p) => p.trim().length > 1 && n.includes(p.trim().toLowerCase()))
      .sort((a, b) => n.indexOf(a.toLowerCase()) - n.indexOf(b.toLowerCase()));
    if (places.length >= 2) {
      const found = searchBuses(ds, riders, places[0], places[1], istNow()).slice(0, 4);
      return found.length
        ? `${words.found}\n` + found.map((r) => line(r.busNumber, r.departure, places[0], places[1], r.departed ? ` (${words.left})` : '')).join('\n')
        : `${words.none} ${places[0]} → ${places[1]}`;
    }
    if (places.length === 1) {
      const found = riders.filter((b) => b.fromText === places[0] || b.toText === places[0]).slice(0, 4);
      return `${words.found}\n` + found.map((b) => line(b.busNumber, b.departure, b.fromText, b.toText, ` (${words.rider})`)).join('\n');
    }
    const stop = timetable ? matchByName(q, stops)[0] : undefined;
    if (stop) {
      const next = departuresFor(ds, { stopId: stop.stopId, now: istNow() }).slice(0, 3);
      const name = pick(stop.name, lang);
      return next.length ? `${words.found} ${name}\n` + next.map((d) => `🚌 ${d.display} · ${pick(d.routeName, lang)}`).join('\n') : `${words.none} ${name}`;
    }
    return riders.length === 0 && (!timetable || stops.length === 0) ? words.empty : null;
  };

  const submit = async (raw: string) => {
    const q = raw.trim();
    if (!q || busy) return;
    setText('');
    say('me', q);
    setBusy(true);
    let reply = local(q);
    if (reply === null) {
      const list = riders.slice(0, 80).map((b) => `${b.busNumber}|${b.fromText}|${b.toText}|${b.departure}|${b.days}`).join('\n');
      const context = `${district === 'Vellore' ? buildAiContext(ds, istNow(), LANG_NAME[lang]) : JSON.stringify({ replyLanguage: LANG_NAME[lang] })}\nDISTRICT: ${district}\nCOMMUNITY_BUSES:\n${list}`;
      reply = (await askGuideAI(q, context)) ?? words.unsure;
    }
    say('bot', reply);
    setBusy(false);
  };

  const onVoice = async () => {
    const heard = await listen(LANG_TAG[lang]);
    if (heard) void submit(heard);
  };

  const chip = 'min-h-[44px] shrink-0 rounded-full border border-brand-300 bg-white px-4 text-sm font-semibold text-brand-800';
  const sample = riders[0] ? `${riders[0].fromText} to ${riders[0].toText}` : '';

  return (
    <div className="grid gap-3">
      <div className="flex items-center gap-3 rounded-2xl bg-brand-800 p-3 text-white">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-xl" aria-hidden="true">🧭</span>
        <div>
          <p className="font-bold">{t('askGuide')}</p>
          <p className="text-sm text-brand-100">📍 {district}</p>
        </div>
      </div>

      <div aria-live="polite" className="flex max-h-[34vh] flex-col gap-2 overflow-y-auto rounded-2xl bg-brand-50 p-3">
        {msgs.map((m) => (
          <div key={m.id} className={`rise max-w-[88%] rounded-2xl px-4 py-2 ${m.from === 'bot' ? 'self-start rounded-bl-sm bg-white shadow-sm' : 'self-end rounded-br-sm bg-brand-700 text-white'}`}>
            <p className="whitespace-pre-line break-words text-base">{m.text}</p>
            {m.from === 'bot' && (
              <button type="button" aria-label={t('readAloud')} onClick={() => speak(m.text, LANG_TAG[lang])} className="min-h-[36px] pr-3 text-lg">🔊</button>
            )}
          </div>
        ))}
        {busy && <p className="self-start rounded-2xl bg-white px-4 py-2 text-slate-500">{words.thinking}</p>}
        <div ref={end} />
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {sample && <button type="button" className={chip} onClick={() => void submit(sample)}>{sample}</button>}
        <button type="button" className={chip} onClick={() => push({ name: 'check' })}>🔎 {t('checkBuses')}</button>
        <button type="button" className={chip} onClick={() => push({ name: 'add' })}>➕ {t('addBus')}</button>
        <button type="button" className={chip} onClick={() => push({ name: 'live' })}>📍 {t('liveBus')}</button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit(text);
        }}
        className="flex items-center gap-2"
      >
        <label htmlFor="guide-q" className="sr-only">{t('type')}</label>
        <input id="guide-q" value={text} maxLength={200} onChange={(e) => setText(e.target.value)} placeholder={t('type')} className="min-h-[48px] min-w-0 flex-1 rounded-full border border-brand-300 bg-white px-4 text-base" />
        <button type="button" aria-label={t('speak')} onClick={() => void onVoice()} className="h-12 w-12 shrink-0 rounded-full border border-brand-300 bg-white">🎤</button>
        <button type="submit" aria-label={t('ask')} disabled={busy} className="h-12 w-12 shrink-0 rounded-full bg-brand-700 text-xl text-white disabled:opacity-50">➤</button>
      </form>
    </div>
  );
}
