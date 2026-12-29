import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { collection, doc, getCountFromServer, getDoc, query, setDoc, where } from 'firebase/firestore';
import { useAuth } from '../../app/auth';
import { db } from '../../lib/firebase';

const TEXT = {
  en: { ask: 'Is this timing right?', yes: 'Right', no: 'Wrong', trusted: 'Confirmed by riders', doubt: 'Riders say this may be wrong', share: 'Share on WhatsApp', failed: 'Could not save. Try again.' },
  ta: { ask: 'இந்த நேரம் சரியா?', yes: 'சரி', no: 'தவறு', trusted: 'பயணிகள் உறுதிசெய்தது', doubt: 'இது தவறாக இருக்கலாம் என்று பயணிகள் கூறுகின்றனர்', share: 'WhatsApp-ல் பகிர்', failed: 'சேமிக்க முடியவில்லை. மீண்டும் முயற்சிக்கவும்.' },
};

/** WhatsApp sharing for every bus, and one right/wrong vote per rider for rider-added buses. */
export default function ResultActions({ busId, message }: { busId?: string; message: string }) {
  const { i18n } = useTranslation();
  const { user } = useAuth();
  const words = i18n.language.startsWith('ta') ? TEXT.ta : TEXT.en;
  const [counts, setCounts] = useState({ yes: 0, no: 0 });
  const [mine, setMine] = useState<boolean | null>(null);
  const [failed, setFailed] = useState(false);

  const load = async (id: string) => {
    const votes = collection(db, 'communityBuses', id, 'votes');
    const [yes, no] = await Promise.all([true, false].map((ok) => getCountFromServer(query(votes, where('ok', '==', ok)))));
    setCounts({ yes: yes!.data().count, no: no!.data().count });
    if (user) setMine((await getDoc(doc(votes, user.uid))).data()?.ok ?? null);
  };

  useEffect(() => {
    if (busId) load(busId).catch(() => undefined);
  }, [busId, user?.uid]);

  const vote = async (ok: boolean) => {
    if (!busId || !user) return;
    setFailed(false);
    try {
      await setDoc(doc(db, 'communityBuses', busId, 'votes', user.uid), { ok });
      await load(busId);
    } catch {
      setFailed(true);
    }
  };

  const link = `https://wa.me/?text=${encodeURIComponent(`${message}\n${window.location.origin}`)}`;
  const button = (ok: boolean) => `min-h-[44px] rounded-xl border border-brand-700 font-semibold ${mine === ok ? 'bg-brand-700 text-white' : 'bg-white text-brand-800'}`;

  return (
    <div className="mt-3 grid gap-2">
      {busId && (
        <>
          {counts.yes >= 3 && counts.yes > counts.no && <p className="font-bold text-brand-700">✅ {words.trusted}</p>}
          {counts.no >= 3 && counts.no >= counts.yes && <p className="font-bold text-amber-800">⚠ {words.doubt}</p>}
          <p className="text-base">{words.ask}</p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" aria-pressed={mine === true} className={button(true)} onClick={() => void vote(true)}>👍 {words.yes} ({counts.yes})</button>
            <button type="button" aria-pressed={mine === false} className={button(false)} onClick={() => void vote(false)}>👎 {words.no} ({counts.no})</button>
          </div>
          {failed && <p role="alert" className="text-red-700">{words.failed}</p>}
        </>
      )}
      <a href={link} target="_blank" rel="noopener noreferrer" className="grid min-h-[44px] place-items-center rounded-xl bg-brand-100 font-semibold text-brand-900">
        📤 {words.share}
      </a>
    </div>
  );
}
