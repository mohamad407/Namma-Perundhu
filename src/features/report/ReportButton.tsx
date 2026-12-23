import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../app/auth';
import { Button, Notice } from '../../components/ui';
import { useOnline } from '../../components/useOnline';
import { REPORT_COOLDOWN_MS } from '../../lib/constants';
import { submitReport } from '../../lib/reports';

const LAST_KEY = 'np-last-report';

type Status = 'idle' | 'sending' | 'sent' | 'limit' | 'rejected' | 'error' | 'blocked' | 'signin';

export function ReportButton({ routeId, tripId, stopId }: { routeId: string; tripId: string; stopId: string }) {
  const { t } = useTranslation();
  const { user, blocked, signIn } = useAuth();
  const online = useOnline();
  const [status, setStatus] = useState<Status>('idle');

  const onTap = () => {
    if (status === 'sending') return;
    if (blocked) return setStatus('blocked');
    if (!user) return setStatus('signin');

    let last = 0;
    try {
      last = Number(localStorage.getItem(LAST_KEY) ?? 0);
    } catch {
      last = 0;
    }
    if (Date.now() - last < REPORT_COOLDOWN_MS) return setStatus('limit');

    // The tap time is what the admin sees, even if the upload waits for the network.
    const tapTime = new Date();
    try {
      localStorage.setItem(LAST_KEY, String(tapTime.getTime()));
    } catch {
      /* cooldown is a convenience; the server rule still enforces it */
    }
    setStatus('sending');
    submitReport(user.uid, { routeId, tripId, stopId, busSeenAt: tapTime })
      .then(() => setStatus('sent'))
      .catch((err: { code?: string }) => {
        try {
          localStorage.removeItem(LAST_KEY);
        } catch {
          /* ignore */
        }
        setStatus(err?.code === 'permission-denied' ? 'rejected' : 'error');
      });
  };

  const message =
    status === 'sending'
      ? online
        ? t('reportSending')
        : t('reportSaved')
      : status === 'sent'
        ? t('reportSent')
        : status === 'limit'
          ? t('reportLimit')
          : status === 'rejected'
            ? t('reportRejected')
          : status === 'error'
            ? t('reportError')
            : status === 'blocked'
              ? t('reportBlocked')
              : status === 'signin'
                ? t('reportNeedsLogin')
                : null;

  return (
    <div className="space-y-3" aria-live="polite">
      {status === 'signin' ? (
        <Button onClick={() => void signIn().then(() => setStatus('idle')).catch(() => setStatus('error'))}>
          {t('signIn')}
        </Button>
      ) : (
        <Button variant="accent" disabled={status === 'sending'} onClick={onTap}>
          <span aria-hidden="true">✋</span> {t('busIsHere')}
        </Button>
      )}
      {message && <Notice tone={status === 'sent' ? 'info' : 'warn'}>{message}</Notice>}
    </div>
  );
}
