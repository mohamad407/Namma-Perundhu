import { useTranslation } from 'react-i18next';
import { langOf } from '../i18n';

const TEXT: Record<string, [string, string]> = {
  en: ['Know a bus timing? Please add it. Your one entry can help another passenger who is waiting for that bus.', 'Add a bus'],
  ta: ['உங்களுக்குப் பேருந்து நேரம் தெரிந்தால், தயவுசெய்து சேருங்கள். உங்கள் ஒரு பதிவு, அந்தப் பேருந்துக்காகக் காத்திருக்கும் இன்னொரு பயணிக்கு உதவும்.', 'பேருந்தைச் சேர்'],
  hi: ['बस का समय पता है? कृपया जोड़ें। आपकी एक जानकारी उस बस का इंतज़ार कर रहे यात्री की मदद कर सकती है।', 'बस जोड़ें'],
};

/** The app's main idea: riders help riders. */
export default function AddBanner({ onAdd }: { onAdd?: () => void }) {
  const { i18n } = useTranslation();
  const [message, action] = TEXT[langOf(i18n.language)] ?? TEXT.en;
  return (
    <div className="grid gap-3 rounded-2xl bg-brand-800 p-4 text-white">
      <p className="text-lg font-semibold">🚌 {message}</p>
      {onAdd && (
        <button type="button" onClick={onAdd} className="min-h-[48px] rounded-xl bg-white font-bold text-brand-900">
          ➕ {action}
        </button>
      )}
    </div>
  );
}
