import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LanguageSwitch, Notice } from '../../components/ui';
import BusRoad from '../../components/BusRoad';
import { useAuth } from '../../app/auth';
import { langOf } from '../../i18n';

const COPY = {
  ta: { head: 'உங்கள் பேருந்து எப்போது வரும்?', about: 'நம்ம பேருந்து வேலூர் பேருந்து நேரங்களைக் காட்டும். முன்னோட்ட வழித்தடம்: காட்பாடி – பாகாயம்.', google: 'Google மூலம் தொடரவும்', what: 'நீங்கள் செய்யக்கூடியவை' },
  en: { head: 'When is your bus coming?', about: 'Namma Perundhu shows bus timings in Vellore. The pilot route runs from Katpadi to Bagayam.', google: 'Continue with Google', what: 'What you can do' },
  hi: { head: 'आपकी बस कब आएगी?', about: 'नम्मा पेरुंदु वेल्लोर की बसों का समय बताता है। पहला मार्ग: काटपाडी से बागायम।', google: 'Google से जारी रखें', what: 'आप क्या कर सकते हैं' },
};

/** Public main page: about the app, with Google sign-in at the top. */
export default function SignInScreen() {
  const { t, i18n } = useTranslation();
  const { signIn } = useAuth();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const configured = Boolean(import.meta.env.VITE_FIREBASE_PROJECT_ID);
  const c = COPY[langOf(i18n.language) as keyof typeof COPY] ?? COPY.en;

  const go = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await signIn();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const features = [
    [t('checkBuses'), t('checkBusesHint')],
    [t('addBus'), t('addBusHint')],
    [t('liveBus'), t('liveHint')],
  ];

  return (
    <>
      <header className="sticky top-0 z-10 glass">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3">
          <span className="text-xl font-bold text-white">{t('appName')}</span>
          <button type="button" onClick={() => void go()} disabled={busy || !configured} className="min-h-[48px] rounded-full bg-brand-700 px-5 font-semibold text-white disabled:opacity-60">
            {t('signIn')}
          </button>
        </div>
      </header>
      <main>
        <section className="min-h-[75vh] text-white [text-shadow:0_2px_16px_#000c]">
          <div className="rise mx-auto max-w-4xl space-y-5 px-4 py-14">
            <h1 className="max-w-xl text-4xl font-bold leading-snug">{c.head}</h1>
            <p className="max-w-lg text-lg text-brand-100">{c.about}</p>
            <button type="button" onClick={() => void go()} disabled={busy || !configured} className="min-h-[52px] rounded-full bg-white px-6 text-lg font-semibold text-brand-900 disabled:opacity-60">
              {busy ? t('loading') : c.google}
            </button>
          </div>
        </section>
        <div className="px-3 pt-3">
          <BusRoad />
        </div>
        <div className="ticker" aria-hidden="true">
          <div>{'காட்பாடி • Katpadi • பாகாயம் • Bagayam • '.repeat(8)}</div>
        </div>
        <div className="glass mx-auto my-8 max-w-4xl space-y-6 rounded-3xl px-5 py-8 text-slate-900">
          {!configured && <Notice tone="warn">{t('notConfigured')}</Notice>}
          {failed && <Notice tone="warn">{t('error')}</Notice>}
          <h2 className="text-2xl font-bold text-brand-900">{c.what}</h2>
          <ul className="divide-y divide-brand-100">
            {features.map(([title, hint]) => (
              <li key={title} className="py-4">
                <h3 className="text-xl font-semibold text-brand-800">{title}</h3>
                <p className="text-slate-700">{hint}</p>
              </li>
            ))}
          </ul>
          <LanguageSwitch />
        </div>
      </main>
    </>
  );
}
