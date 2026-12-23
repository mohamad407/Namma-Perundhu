import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNav } from '../../app/nav';
import { useAuth } from '../../app/auth';
import { Button, Notice, Screen } from '../../components/ui';
import { compressImage, PhotoTooLargeError, uploadPhoto } from '../../lib/photos';

type Status = 'idle' | 'compressing' | 'ready' | 'uploading' | 'done' | 'large' | 'error';

export default function PhotoScreen({ routeId, stopId }: { routeId: string; stopId: string }) {
  const { t } = useTranslation();
  const { back } = useNav();
  const { user, signIn } = useAuth();
  const [blob, setBlob] = useState<Blob | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>('idle');

  useEffect(() => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [blob]);

  const onPick = async (file: File | undefined) => {
    if (!file) return;
    setStatus('compressing');
    try {
      setBlob(await compressImage(file));
      setStatus('ready');
    } catch (e) {
      setStatus(e instanceof PhotoTooLargeError ? 'large' : 'error');
    }
  };

  const send = async () => {
    if (!blob || !user) return;
    setStatus('uploading');
    try {
      await uploadPhoto(user.uid, routeId, stopId, blob);
      setStatus('done');
      setBlob(null);
    } catch {
      setStatus('error');
    }
  };

  return (
    <Screen title={t('addPhoto')} onBack={back}>
      {!user ? (
        <div className="space-y-3">
          <Notice>{t('reportNeedsLogin')}</Notice>
          <Button onClick={() => void signIn()}>{t('signIn')}</Button>
        </div>
      ) : (
        <>
          <label
            htmlFor="photo-input"
            className="flex min-h-[48px] cursor-pointer items-center gap-3 rounded-2xl bg-brand-700 px-5 py-3 text-lg font-semibold text-white"
          >
            📷 {t('choosePhoto')}
          </label>
          <input
            id="photo-input"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            capture="environment"
            className="sr-only"
            onChange={(e) => void onPick(e.target.files?.[0])}
          />

          {preview && <img src={preview} alt="" className="w-full rounded-xl border-2 border-brand-700" />}

          {status === 'ready' && <Button variant="accent" onClick={() => void send()}>{t('send')}</Button>}
          {status === 'uploading' && <Notice>{t('loading')}</Notice>}
          {status === 'done' && <Notice>{t('photoPending')}</Notice>}
          {status === 'large' && <Notice tone="warn">{t('photoTooLarge')}</Notice>}
          {status === 'error' && <Notice tone="warn">{t('error')}</Notice>}
        </>
      )}
    </Screen>
  );
}
