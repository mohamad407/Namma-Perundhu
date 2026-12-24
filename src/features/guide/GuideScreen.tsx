import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DataGate } from '../../components/DataGate';
import { Button, Notice } from '../../components/ui';
import { useNav } from '../../app/nav';
import type { Dataset } from '../../lib/derive';
import { departuresFor, pick, stopIndex } from '../../lib/derive';
import { buildAiContext, matchByName, normalizeText } from '../../lib/guide';
import { askGuideAI } from '../../lib/ai';
import { listen, speak } from '../../lib/speech';
import { istNow } from '../../lib/time';
import { LANG_NAME, LANG_TAG, langOf } from '../../i18n';

type Msg = { id: number; from: 'bot' | 'me'; text: string };
type Opt = { label: string; onPick: () => void };

const SAY = {
  en: { hello: 'Vanakkam! Type a stop name and I will show the next buses.', empty: 'No timetable has been added yet. An admin needs to add routes first.', none: 'No more buses listed today for', next: 'Next buses at', unsure: 'I could not find that. Type a stop name, or use a button below.' },
  ta: { hello: 'வணக்கம்! நிறுத்தத்தின் பெயரைத் தட்டச்சு செய்யுங்கள். அடுத்த பேருந்துகளைக் காட்டுகிறேன்.', empty: 'இன்னும் நேர அட்டவணை சேர்க்கப்படவில்லை. நிர்வாகி முதலில் வழித்தடங்களைச் சேர்க்க வேண்டும்.', none: 'இன்று வேறு பேருந்துகள் பட்டியலில் இல்லை:', next: 'அடுத்த பேருந்துகள்:', unsure: 'கண்டுபிடிக்க முடியவில்லை. நிறுத்தத்தின் பெயரைத் தட்டச்சு செய்யுங்கள்.' },
  hi: { hello: 'नमस्ते! स्टॉप का नाम लिखें, मैं अगली बसें बताऊँगा।', empty: 'अभी कोई समय-सारणी नहीं जोड़ी गई है। पहले एडमिन को रूट जोड़ने होंगे।', none: 'आज और कोई बस सूची में नहीं है:', next: 'अगली बसें:', unsure: 'नहीं मिला। स्टॉप का नाम लिखें।' },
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
  const lang = langOf(i18n.language);
  const stops = useMemo(() => stopIndex(ds.routes), [ds]);

  const nextId = useRef(1);
  const defaultOpts = (): Opt[] => [{ label: t('checkBuses'), onPick: () => push({ name: 'check' }) }];

  const [msgs, setMsgs] = useState<Msg[]>(() => [{ id: 0, from: 'bot', text: t('guideAsk') }]);
  const [opts, setOpts] = useState<Opt[]>(defaultOpts);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  const say = (from: 'bot' | 'me', s: string) => setMsgs((m) => [...m, { id: nextId.current++, from, text: s }]);

  const submit = async (raw: string) => {
    const q = raw.trim();
    if (!q || busy) return;
    setText('');
    say('me', q);
    setOpts([]);
    setBusy(true);

    const words = SAY[lang as keyof typeof SAY] ?? SAY.en;
    const stop = matchByName(q, stops)[0];
    let reply: string;
    if (/^(hi|hello|hey|vanakkam|வணக்கம்|नमस्ते)$/.test(normalizeText(q))) reply = words.hello;
    else if (stops.length === 0) reply = words.empty;
    else if (stop) {
      const next = departuresFor(ds, { stopId: stop.stopId, now: istNow() }).slice(0, 3);
      const name = pick(stop.name, lang);
      reply = next.length
        ? `${words.next} ${name}\n` + next.map((d) => `${d.display} · ${pick(d.routeName, lang)}`).join('\n')
        : `${words.none} ${name}`;
    } else reply = (await askGuideAI(q, buildAiContext(ds, istNow(), LANG_NAME[lang]))) ?? words.unsure;
    say('bot', reply);
    setOpts([...defaultOpts(), { label: t('liveBus'), onPick: () => push({ name: 'live' }) }]);
    setBusy(false);
  };

  const onVoice = async () => {
    const heard = await listen(LANG_TAG[lang]);
    if (heard) void submit(heard);
  };

  return (
    <>
      <p className="text-lg">{t('guideHint')}</p>

      <div aria-live="polite" className="space-y-3">
        {msgs.map((m) => (
          <div
            key={m.id}
            className={
              m.from === 'bot' ? 'mr-6 rounded-2xl bg-brand-50 p-3' : 'ml-6 rounded-2xl bg-brand-100 p-3'
            }
          >
            <p className="whitespace-pre-line text-base">{m.text}</p>
            {m.from === 'bot' && (
              <button
                type="button"
                onClick={() => speak(m.text, LANG_TAG[lang])}
                className="mt-2 min-h-[48px] font-semibold text-brand-800 underline"
              >
                🔊 {t('readAloud')}
              </button>
            )}
          </div>
        ))}
      </div>

      {busy && <Notice>{t('loading')}</Notice>}

      <div className="grid gap-3">
        {opts.map((o) => (
          <Button key={o.label} variant="secondary" onClick={o.onPick}>
            {o.label}
          </Button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit(text);
        }}
        className="flex flex-wrap gap-2"
      >
        <label htmlFor="guide-q" className="sr-only">
          {t('type')}
        </label>
        <input
          id="guide-q"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t('type')}
          className="min-h-[48px] flex-1 rounded-xl border-2 border-brand-700 bg-white px-3 text-lg"
        />
        <button type="submit" className="min-h-[48px] rounded-xl bg-brand-700 px-4 text-lg font-semibold text-white">
          {t('ask')}
        </button>
        <button
          type="button"
          onClick={() => void onVoice()}
          className="min-h-[48px] rounded-xl border-2 border-brand-700 bg-white px-4 text-lg font-semibold"
        >
          🎤 {t('speak')}
        </button>
      </form>
    </>
  );
}
