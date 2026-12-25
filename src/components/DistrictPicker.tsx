import { useTranslation } from 'react-i18next';
import { DISTRICTS } from '../lib/district';

const LABEL: Record<string, string> = { ta: 'மாவட்டம்', hi: 'ज़िला', en: 'District' };

export default function DistrictPicker({ value, onChange }: { value: string; onChange: (name: string) => void }) {
  const { i18n } = useTranslation();
  const lang = i18n.language.slice(0, 2);
  return (
    <label className="grid gap-1 font-semibold">
      📍 {LABEL[lang] ?? LABEL.en}
      <select value={value} onChange={(e) => onChange(e.target.value)} className="min-h-[52px] w-full rounded-xl border border-brand-300 bg-white px-3 text-lg text-slate-900">
        {DISTRICTS.map(([en, ta]) => (
          <option key={en} value={en}>
            {lang === 'ta' ? ta : en}
          </option>
        ))}
      </select>
    </label>
  );
}
