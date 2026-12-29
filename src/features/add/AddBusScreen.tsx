import { from12 } from '../../lib/time';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Notice, Screen } from '../../components/ui';
import BusLoader from '../../components/BusLoader';
import { useAuth } from '../../app/auth';
import { useNav } from '../../app/nav';
import { langOf } from '../../i18n';
import { withTimeout } from '../../lib/timeout';
import { addCommunityBus, listActiveCommunityBuses, validateCommunityInput, type CommunityInput, type Days } from '../../lib/community';
import { PHOTO_UPLOAD_ENABLED, PhotoTooLargeError, compressImage, uploadSignedImage } from '../../lib/photos';

import DistrictPicker from '../../components/DistrictPicker';
import { useDistrict } from '../../lib/district';

const WAIT = {
  ta: { sending: 'அனுப்புகிறது…', queued: 'சர்வர் இன்னும் உறுதி செய்யவில்லை. இணைய இணைப்பைச் சரிபார்த்து, இந்தப் பக்கத்தைத் திறந்தே வைக்கவும்.' },
  en: { sending: 'Submitting…', queued: 'The server has not confirmed this yet. Check your internet and keep the app open.' },
  hi: { sending: 'भेजा जा रहा है…', queued: 'सर्वर ने अभी पुष्टि नहीं की है। इंटरनेट जाँचें और ऐप खुला रखें।' },
};

type Errors = Partial<Record<keyof CommunityInput, string>>;
const EMPTY: CommunityInput = { busNumber: '', busName: '', fromText: '', toText: '', departure: '', days: 'daily' };

export default function AddBusScreen() {
  const { t, i18n } = useTranslation();
  const wait = WAIT[langOf(i18n.language) as keyof typeof WAIT] ?? WAIT.en;
  const { back } = useNav();
  const { user, signIn } = useAuth();
  const [form, setForm] = useState<CommunityInput>(EMPTY);
  const [photo, setPhoto] = useState<File | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<'idle' | 'saving' | 'queued' | 'dup' | 'done' | 'error' | 'large'>('idle');

  const [district, setDistrict] = useDistrict();

  // Wake a sleeping Render server early, so a photo upload does not wait for it.
  useEffect(() => {
    const api = import.meta.env.VITE_API_BASE_URL;
    if (api) void fetch(`${api.replace(/\/$/, '')}/api/health`).catch(() => undefined);
  }, []);

  const [detail, setDetail] = useState('');
  const [pm, setPm] = useState(false);

  const set = <K extends keyof CommunityInput>(k: K, v: CommunityInput[K]) => setForm((f) => ({ ...f, [k]: v }));

  const reasonText = (reason: string) =>
    reason === 'required'
      ? t('fieldRequired')
      : reason === 'time'
        ? t('fieldTime')
        : reason === 'length'
          ? t('fieldLength')
          : t('fieldInvalid');

  const submit = async () => {
    if (!user) return;
    setStatus('idle');
    const v = validateCommunityInput({ ...form, departure: from12(form.departure, pm) });
    if (!v.ok) {
      setErrors({ [v.field]: reasonText(v.reason) });
      return;
    }
    setErrors({});
    setStatus('saving');
    try {
      let photoUrl: string | undefined;
      if (photo && PHOTO_UPLOAD_ENABLED) {
        const blob = await compressImage(photo);
        photoUrl = (await withTimeout(uploadSignedImage(blob), 90_000)).secure_url;
      }
      // The same bus, route and time already listed: do not create a second copy.
      const same = (x: string, y: string) => x.trim().toLowerCase() === y.trim().toLowerCase();
      const existing = await withTimeout(listActiveCommunityBuses(), 8_000).catch(() => []);
      const b = v.value;
      if (existing.some((e) => same(e.busNumber, b.busNumber) && same(e.fromText, b.fromText) && same(e.toText, b.toText) && e.departure === b.departure && (e.district ?? 'Vellore') === district)) {
        setStatus('dup');
        return;
      }
      const write = addCommunityBus(user.uid, { ...v.value, photoUrl, district });
      // Firestore confirms only when the server answers; do not keep the button stuck until then.
      const slow = setTimeout(() => setStatus('queued'), 8_000);
      try {
        await write;
      } finally {
        clearTimeout(slow);
      }
      setForm(EMPTY);
      setPhoto(null);
      setStatus('done');
    } catch (e) {
      console.error('Add bus failed', e);
      const err = e as { code?: string; message?: string };
      setDetail(err.code ?? err.message ?? 'unknown');
      setStatus(e instanceof PhotoTooLargeError ? 'large' : 'error');
    }
  };

  if (!user) {
    return (
      <Screen title={t('addBus')} onBack={back}>
        <Notice>{t('signInTitle')}</Notice>
        <Button onClick={() => void signIn()}>{t('signIn')}</Button>
      </Screen>
    );
  }

  const field = (id: 'busNumber' | 'busName' | 'fromText' | 'toText' | 'departure', label: string, placeholder?: string) => (
    <div>
      <label htmlFor={`f-${id}`} className="block text-lg font-semibold">
        {label}
      </label>
      <input
        id={`f-${id}`}
        value={form[id]}
        placeholder={placeholder}
        onChange={(e) => set(id, e.target.value)}
        aria-invalid={errors[id] ? true : undefined}
        className="mt-1 min-h-[48px] w-full rounded-xl border-2 border-brand-700 bg-white px-3 text-lg"
      />
      {errors[id] && <p className="mt-1 text-base font-semibold text-brand-800">{errors[id]}</p>}
    </div>
  );

  return (
    <Screen title={t('addBus')} onBack={back}>
      <p className="text-lg">{t('addBusHint')}</p>
      <DistrictPicker value={district} onChange={setDistrict} />
      {field('busNumber', t('busNumber'), 'TN-01')}
      {field('busName', t('busName'))}
      {field('fromText', t('currentPlace'))}
      {field('toText', t('destinationPlace'))}
      {field('departure', t('departure'), '6:30')}
      <div role="group" aria-label="AM or PM" className="grid grid-cols-2 gap-2">
        {([['AM', false], ['PM', true]] as const).map(([label, value]) => (
          <button
            key={label}
            type="button"
            aria-pressed={pm === value}
            onClick={() => setPm(value)}
            className={`min-h-[48px] rounded-xl border-2 border-brand-700 text-lg font-bold ${pm === value ? 'bg-brand-700 text-white' : 'bg-white text-brand-800'}`}
          >
            {label}
          </button>
        ))}
      </div>

      <fieldset className="space-y-2">
        <legend className="text-lg font-semibold">{t('runsOn')}</legend>
        {(['daily', 'weekdays'] as Days[]).map((d) => (
          <label key={d} className="flex min-h-[48px] items-center gap-3 text-lg">
            <input type="radio" name="days" checked={form.days === d} onChange={() => set('days', d)} className="h-6 w-6" />
            {d === 'daily' ? t('daily') : t('weekdays')}
          </label>
        ))}
      </fieldset>

      <div>
        <label htmlFor="photo" className="block text-lg font-semibold">
          {t('photoOptional')}
        </label>
        {PHOTO_UPLOAD_ENABLED ? (
          <input
            id="photo"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
            className="mt-1 min-h-[48px] w-full text-base"
          />
        ) : (
          <p className="mt-1 text-base text-slate-700">{t('photoUnavailable')}</p>
        )}
      </div>

      <Button variant="accent" onClick={() => void submit()} disabled={status === 'saving' || status === 'queued'}>
        {status === 'saving' || status === 'queued' ? <BusLoader label={wait.sending} /> : t('submitBus')}
      </Button>
      {status === 'queued' && <Notice tone="warn">{wait.queued}</Notice>}
      {status === 'dup' && <Notice tone="warn">{i18n.language.startsWith('ta') ? 'இந்தப் பேருந்து நேரம் ஏற்கெனவே சேர்க்கப்பட்டுள்ளது.' : 'This bus and time are already listed.'}</Notice>}
      {status === 'done' && <Notice>{t('busAdded')}</Notice>}
      {status === 'large' && <Notice tone="warn">{t('photoTooLarge')}</Notice>}
      {status === 'error' && (
        <Notice tone="warn">
          {t('error')} <span className="block break-all text-sm">({detail})</span>
          {detail === 'permission-denied' && (
            <span className="block">{i18n.language.startsWith('ta') ? 'ஒரு பேருந்து சேர்த்த பிறகு 2 நிமிடங்கள் காத்திருக்கவும்.' : 'If you just added a bus, wait 2 minutes and try again.'}</span>
          )}
        </Notice>
      )}
    </Screen>
  );
}
