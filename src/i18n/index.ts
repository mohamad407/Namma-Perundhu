import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import ta from './locales/ta.json';

export const LANGS = ['ta', 'en', 'hi'] as const;
export type Lang = (typeof LANGS)[number];

export const LANG_TAG: Record<Lang, string> = { ta: 'ta-IN', en: 'en-IN', hi: 'hi-IN' };
export const LANG_NAME: Record<Lang, string> = { ta: 'Tamil', en: 'English', hi: 'Hindi' };
export const LANG_LABEL: Record<Lang, string> = { ta: 'தமிழ்', en: 'English', hi: 'हिन्दी' };

export function langOf(language: string): Lang {
  const base = language.slice(0, 2);
  return (LANGS as readonly string[]).includes(base) ? (base as Lang) : 'ta';
}

/**
 * Tamil (the default) ships in the first download. English and Hindi load on demand,
 * which keeps the main bundle under its size budget.
 */
const loaders: Record<'en' | 'hi', () => Promise<{ default: Record<string, string> }>> = {
  en: () => import('./locales/en.json'),
  hi: () => import('./locales/hi.json'),
};

export async function ensureLanguage(lng: Lang): Promise<void> {
  if (lng === 'ta' || i18n.hasResourceBundle(lng, 'translation')) return;
  const mod = await loaders[lng]();
  i18n.addResourceBundle(lng, 'translation', mod.default, true, true);
}

const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('np-lang') : null;
const startLang: Lang = saved && (LANGS as readonly string[]).includes(saved) ? (saved as Lang) : 'ta';

i18n.use(initReactI18next).init({
  resources: { ta: { translation: ta } },
  lng: 'ta',
  fallbackLng: 'ta',
  interpolation: { escapeValue: false },
});

if (startLang !== 'ta') {
  void ensureLanguage(startLang).then(() => i18n.changeLanguage(startLang));
}

i18n.on('languageChanged', (lng) => {
  try {
    localStorage.setItem('np-lang', lng);
  } catch {
    /* storage may be unavailable; the app still works */
  }
});

export default i18n;
