import { useTranslation } from 'react-i18next';
import { useNav } from '../app/nav';
import { langOf } from '../i18n';

const LABELS = {
  en: ['Home', 'Search', 'Live', 'Add', 'Profile'],
  ta: ['முகப்பு', 'தேடு', 'நேரலை', 'சேர்', 'கணக்கு'],
  hi: ['होम', 'खोजें', 'लाइव', 'जोड़ें', 'प्रोफ़ाइल'],
};
const TABS = [
  ['home', 'M3 11l9-8 9 8M5 10v10h14V10'],
  ['check', 'M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4'],
  ['live', 'M12 21s7-6 7-12a7 7 0 10-14 0c0 6 7 12 7 12zM12 7v4'],
  ['add', 'M12 5v14M5 12h14'],
  ['profile', 'M12 4a4 4 0 100 8 4 4 0 000-8zM4 21c1-7 15-7 16 0'],
] as const;

export default function BottomNav() {
  const { i18n } = useTranslation();
  const { screen, push } = useNav();
  const labels = LABELS[langOf(i18n.language) as keyof typeof LABELS] ?? LABELS.en;
  return (
    <nav className="glass bottom-nav">
      {TABS.map(([name, d], i) => (
        <button key={name} type="button" aria-current={screen.name === name ? 'page' : undefined} onClick={() => screen.name !== name && push({ name })}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={d} />
          </svg>
          {labels[i]}
        </button>
      ))}
    </nav>
  );
}
