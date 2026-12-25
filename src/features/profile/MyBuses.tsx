import { to12 } from '../../lib/time';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../app/auth';
import { langOf } from '../../i18n';
import { deleteCommunityBus, listActiveCommunityBuses, type CommunityBus } from '../../lib/community';

const TEXT = {
  en: { mine: 'Buses you added', all: 'All submitted buses', none: 'No buses yet.', del: 'Delete', sure: 'Tap again to delete', failed: 'Could not complete this. Check your internet and try again.' },
  ta: { mine: 'நீங்கள் சேர்த்த பேருந்துகள்', all: 'சேர்க்கப்பட்ட அனைத்துப் பேருந்துகள்', none: 'பேருந்துகள் இல்லை.', del: 'நீக்கு', sure: 'நீக்க மீண்டும் தட்டவும்', failed: 'முடியவில்லை. இணைய இணைப்பைச் சரிபார்த்து மீண்டும் முயற்சிக்கவும்.' },
  hi: { mine: 'आपकी जोड़ी बसें', all: 'सभी जोड़ी गई बसें', none: 'अभी कोई बस नहीं।', del: 'हटाएँ', sure: 'हटाने के लिए फिर दबाएँ', failed: 'नहीं हो सका। इंटरनेट जाँचकर फिर कोशिश करें।' },
};

/** Uploaders can delete their own buses; admins can delete any. */
export default function MyBuses() {
  const { i18n } = useTranslation();
  const { user, isAdmin } = useAuth();
  const words = TEXT[langOf(i18n.language) as keyof typeof TEXT] ?? TEXT.en;
  const [buses, setBuses] = useState<CommunityBus[] | null>(null);
  const [asking, setAsking] = useState('');
  const [failed, setFailed] = useState(false);
  const [find, setFind] = useState('');
  const [limit, setLimit] = useState(10);

  useEffect(() => {
    listActiveCommunityBuses()
      .then(setBuses)
      .catch(() => setFailed(true));
  }, []);

  const remove = async (id: string) => {
    if (asking !== id) return setAsking(id);
    setAsking('');
    setFailed(false);
    try {
      await deleteCommunityBus(id);
      setBuses((list) => (list ?? []).filter((b) => b.id !== id));
    } catch {
      setFailed(true);
    }
  };

  const shown = (buses ?? []).filter((b) => isAdmin || b.addedBy === user?.uid);
  const q = find.trim().toLowerCase();
  const matched = shown.filter((b) => `${b.busNumber} ${b.fromText} ${b.toText}`.toLowerCase().includes(q));
  return (
    <section className="grid gap-2">
      <h2 className="text-xl font-bold text-brand-900">{isAdmin ? words.all : words.mine}</h2>
      {failed && <p role="alert" className="text-red-700">{words.failed}</p>}
      {buses === null && !failed && <p>…</p>}
      {buses !== null && shown.length === 0 && <p>{words.none}</p>}
      {shown.length > 10 && (
        <input
          type="search"
          value={find}
          onChange={(e) => {
            setFind(e.target.value);
            setLimit(10);
          }}
          placeholder="🔎"
          aria-label="Filter buses"
          className="min-h-[48px] w-full rounded-xl border border-brand-300 px-4"
        />
      )}
      {matched.slice(0, limit).map((b) => (
        <div key={b.id} className="flex items-center justify-between gap-3 rounded-xl border border-brand-200 bg-white p-3">
          <div className="min-w-0">
            <p className="font-bold">{b.busNumber} · {to12(b.departure)}</p>
            <p className="break-words text-slate-600">{b.fromText} → {b.toText}</p>
          </div>
          <button type="button" onClick={() => void remove(b.id)} className={`min-h-[48px] shrink-0 rounded-xl border border-red-700 px-3 font-semibold ${asking === b.id ? 'bg-red-700 text-white' : 'text-red-700'}`}>
            {asking === b.id ? words.sure : words.del}
          </button>
        </div>
      ))}
      {matched.length > limit && (
        <button type="button" onClick={() => setLimit(limit + 10)} className="min-h-[48px] rounded-xl bg-brand-100 font-semibold text-brand-900">
          + {Math.min(10, matched.length - limit)} ({limit}/{matched.length})
        </button>
      )}
    </section>
  );
}
