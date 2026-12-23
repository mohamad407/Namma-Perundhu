import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DataGate } from '../../components/DataGate';
import { Button, Notice } from '../../components/ui';
import { useNav } from '../../app/nav';
import type { Dataset } from '../../lib/derive';
import { pick, stopIndex } from '../../lib/derive';
import { buildAiContext, matchByName } from '../../lib/guide';
import { askGuideAI } from '../../lib/ai';
import { listen, speak } from '../../lib/speech';
import { istNow } from '../../lib/time';
import { LANG_NAME, LANG_TAG, langOf } from '../../i18n';

type Msg = { id: number; from: 'bot' | 'me'; text: string };
type Opt = { label: string; onPick: () => void };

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

    const hits = matchByName(q, stops);
    if (hits.length > 0) {
      say('bot', t('guideDidYouMean'));
      setOpts([
        ...hits.map((s) => ({
          label: pick(s.name, lang),
          onPick: () => push({ name: 'check' }),
        })),
        ...defaultOpts(),
      ]);
    } else {
      const answer = await askGuideAI(q, buildAiContext(ds, istNow(), LANG_NAME[lang]));
      say('bot', answer ?? t('guideUnsure'));
      setOpts(defaultOpts());
    }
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
              m.from === 'bot' ? 'mr-6 rounded-2xl border-2 border-brand-700 bg-white p-4' : 'ml-6 rounded-2xl bg-amber-100 p-4'
            }
          >
            <p className="text-lg">{m.text}</p>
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
