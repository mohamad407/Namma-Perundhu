import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import BusLoader from './BusLoader';
import { useData } from '../app/data';
import type { Dataset } from '../lib/derive';
import { Button, Notice, Screen } from './ui';
import { useOnline } from './useOnline';

/** Screen wrapper that handles loading, error and offline states before rendering data. */
export function DataGate({
  title,
  onBack,
  children,
}: {
  title: string;
  onBack?: () => void;
  children: (ds: Dataset) => ReactNode;
}) {
  const { t } = useTranslation();
  const { status, data, reload, configured } = useData();
  const online = useOnline();
  return (
    <Screen title={title} onBack={onBack}>
      {!online && <Notice tone="warn">{t('offline')}</Notice>}
      {status === 'loading' && <BusLoader label={t('loading')} />}
      {status === 'error' && (
        <div className="space-y-3">
          {!configured && <Notice tone="warn">{t('notConfigured')}</Notice>}
          <Notice tone="warn">{t('error')}</Notice>
          <Button onClick={reload}>↻ {t('retry')}</Button>
        </div>
      )}
      {status === 'ready' && data && children(data)}
    </Screen>
  );
}
