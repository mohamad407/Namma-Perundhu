import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ensureLanguage, LANG_LABEL, LANGS, type Lang, langOf } from '../i18n';
import i18n from '../i18n';
import { useAuth } from '../app/auth';

type Variant = 'primary' | 'secondary' | 'accent';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-brand-700 text-white active:bg-brand-800',
  secondary: 'bg-white text-brand-900 border border-brand-200 shadow-sm hover:bg-brand-50',
  accent: 'bg-brand-100 text-brand-900 border border-brand-300',
};

/** 48px minimum touch target, full width, one clear action per screen. */
export function Button({
  variant = 'primary',
  className = '',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      className={`flex min-h-[48px] w-full items-center gap-3 rounded-2xl px-5 py-3 text-left text-lg font-semibold disabled:opacity-60 ${VARIANTS[variant]} ${className}`}
      {...rest}
    />
  );
}

export function TextSizeToggle() {
  const { t } = useTranslation();
  const [large, setLarge] = useState(() => {
    try {
      return localStorage.getItem('np-large') === '1';
    } catch {
      return false;
    }
  });
  useEffect(() => {
    document.documentElement.classList.toggle('text-large', large);
    try {
      localStorage.setItem('np-large', large ? '1' : '0');
    } catch {
      /* preference is optional */
    }
  }, [large]);
  return (
    <button
      type="button"
      aria-pressed={large}
      onClick={() => setLarge((v) => !v)}
      className="min-h-[48px] rounded-xl border-2 border-white px-3 text-base font-semibold"
    >
      Aa {large ? t('textNormal') : t('textLarge')}
    </button>
  );
}

export function LanguageSwitch() {
  const current = langOf(i18n.language);
  return (
    <div role="group" aria-label="Language" className="grid grid-cols-3 gap-2">
      {LANGS.map((l: Lang) => (
        <button
          key={l}
          type="button"
          aria-pressed={current === l}
          onClick={() => void ensureLanguage(l).then(() => i18n.changeLanguage(l))}
          className={`min-h-[48px] rounded-xl px-2 text-lg font-semibold ${
            current === l ? 'bg-brand-700 text-white' : 'border-2 border-brand-700 bg-white text-brand-900'
          }`}
        >
          {LANG_LABEL[l]}
        </button>
      ))}
    </div>
  );
}

export function Header({ title, onBack }: { title: string; onBack?: () => void }) {
  const { t } = useTranslation();
  const { user, signOut } = useAuth();
  const h1 = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    h1.current?.focus();
  }, [title]);
  return (
    <header className="sticky top-0 z-10 bg-brand-700 text-white">
      <div className="mx-auto flex max-w-xl flex-wrap items-center gap-3 px-4 py-3">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="min-h-[48px] rounded-xl bg-white/15 px-4 text-lg font-semibold"
          >
            ← {t('back')}
          </button>
        )}
        <h1 ref={h1} tabIndex={-1} className="text-xl font-bold leading-tight outline-none">
          {title}
        </h1>
        <div className="ml-auto flex items-center gap-2">
          <TextSizeToggle />
          {user && (
            <button type="button" onClick={() => void signOut()} className="min-h-[48px] rounded-xl bg-white px-3 text-base font-semibold text-brand-800">
              {t('signOut')}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

export function Screen({ title, onBack, children }: { title: string; onBack?: () => void; children: ReactNode }) {
  return (
    <>
      <Header title={title} onBack={onBack} />
      <main className="mx-auto max-w-xl space-y-4 px-4 py-5">{children}</main>
    </>
  );
}

export function Notice({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'warn' }) {
  const cls = tone === 'warn' ? 'bg-amber-100 text-amber-900' : 'bg-white text-slate-900 border-2 border-brand-700';
  return (
    <p role="status" className={`rounded-xl p-4 text-lg font-semibold ${cls}`}>
      {children}
    </p>
  );
}

export function Empty({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="rounded-xl border-2 border-dashed border-brand-700 bg-white p-5">
      <p className="text-lg font-semibold">{title}</p>
      {hint && <p className="mt-1 text-base text-slate-700">{hint}</p>}
    </div>
  );
}
