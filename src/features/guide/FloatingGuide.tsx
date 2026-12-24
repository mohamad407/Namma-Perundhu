import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useData } from '../../app/data';
import { GuideChat } from './GuideScreen';

/** Vazhikaatti, docked bottom right on the dashboard. */
export default function FloatingGuide() {
  const { t } = useTranslation();
  const { status, data, reload } = useData();
  const [open, setOpen] = useState(false);
  const corner = { bottom: 'calc(5.5rem + env(safe-area-inset-bottom, 0px))' };

  return (
    <div className="fixed right-4 z-20 flex flex-col items-end gap-3" style={corner} onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
      {open && (
        <section aria-label={t('askGuide')} className="rise max-h-[60vh] w-[calc(100vw-2rem)] max-w-sm origin-bottom-right space-y-3 overflow-y-auto rounded-3xl border border-brand-200 bg-white p-4 shadow-2xl">
          {status === 'loading' && <p>{t('loading')}</p>}
          {status === 'error' && <button type="button" onClick={reload} className="min-h-[48px] font-semibold text-brand-800">{t('error')} ↻ {t('retry')}</button>}
          {status === 'ready' && data && <GuideChat ds={data} />}
        </section>
      )}
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="min-h-[56px] rounded-full bg-brand-700 px-5 text-base font-semibold text-white shadow-lg">
        {open ? '✕' : t('askGuide')}
      </button>
    </div>
  );
}
