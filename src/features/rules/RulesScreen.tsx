import { useTranslation } from 'react-i18next';
import { Button, LanguageSwitch } from '../../components/ui';
import { langOf } from '../../i18n';

const KEY = 'np-rules-v1';
export const rulesAccepted = () => {
  try {
    return localStorage.getItem(KEY) === 'yes';
  } catch {
    return false;
  }
};

type Part = [string, string[]];
const TEXT: Record<string, { title: string; agree: string; request: string; parts: Part[] }> = {
  en: {
    title: 'How Namma Perundhu works',
    agree: 'I understand and agree',
    request: 'Know a bus timing? Please add it. Your one entry can help another passenger who is waiting for that bus.',
    parts: [
      ['How to use it', ['Choose your district, type From and To, then search.', 'Tap a bus to see where riders sharing their location are.']],
      ['How you can help', ['Add a missing bus with the correct time and places.', 'Share your location only while you are on that bus.', 'Delete your own entry from Profile if it is wrong.']],
      ['Rules', ['Do not add false buses or times.', 'Do not upload photos that show faces or private details, or anything offensive.', 'Admins can remove entries and block users who break these rules.']],
      ['Your data', ['We use your Google name and email to sign you in.', 'Buses and photos you add are visible to other users.', 'Shared location is visible to signed-in users for up to 15 minutes. Its coordinates are sent to OpenStreetMap and OSRM map services. Questions you ask Vazhikaatti may be sent to Google’s AI.']],
      ['Please note', ['This is an independent app, not an official government service. Timings may be wrong, so confirm before an important journey.']],
    ],
  },
  ta: {
    title: 'நம்ம பேருந்து எப்படி செயல்படுகிறது',
    agree: 'புரிந்துகொண்டேன், ஒப்புக்கொள்கிறேன்',
    request: 'உங்களுக்குப் பேருந்து நேரம் தெரிந்தால், தயவுசெய்து சேருங்கள். உங்கள் ஒரு பதிவு, அந்தப் பேருந்துக்காகக் காத்திருக்கும் இன்னொரு பயணிக்கு உதவும்.',
    parts: [
      ['பயன்படுத்தும் முறை', ['மாவட்டத்தைத் தேர்ந்தெடுத்து, புறப்படும் இடமும் சேரும் இடமும் தட்டச்சு செய்து தேடுங்கள்.', 'இருப்பைப் பகிரும் பயணிகள் எங்கே இருக்கிறார்கள் என்று பார்க்க பேருந்தைத் தட்டுங்கள்.']],
      ['நீங்கள் உதவும் வழிகள்', ['விடுபட்ட பேருந்தைச் சரியான நேரம், இடங்களுடன் சேருங்கள்.', 'அந்தப் பேருந்தில் இருக்கும்போது மட்டும் இருப்பைப் பகிருங்கள்.', 'தவறான பதிவை கணக்குப் பக்கத்தில் நீக்குங்கள்.']],
      ['விதிமுறைகள்', ['பொய்யான பேருந்து அல்லது நேரத்தைச் சேர்க்காதீர்கள்.', 'முகங்கள், தனிப்பட்ட விவரங்கள் அல்லது ஆபாசமான படங்களைப் பதிவேற்றாதீர்கள்.', 'விதிகளை மீறுபவர்களின் பதிவுகளை நீக்கவும் அவர்களைத் தடுக்கவும் நிர்வாகிக்கு உரிமை உண்டு.']],
      ['உங்கள் தகவல்', ['உள்நுழைய உங்கள் Google பெயரும் மின்னஞ்சலும் பயன்படுகின்றன.', 'நீங்கள் சேர்க்கும் பேருந்தும் படமும் மற்றவர்களுக்குத் தெரியும்.', 'பகிரும் இருப்பு உள்நுழைந்த பயனர்களுக்கு 15 நிமிடங்கள் வரை தெரியும். இடப்பெயருக்காக அதன் ஆயத்தொலைவுகள் OpenStreetMap மற்றும் OSRM வரைபடச் சேவைகளுக்கு அனுப்பப்படும். வழிகாட்டியிடம் கேட்கும் கேள்விகள் Google AI-க்கு அனுப்பப்படலாம்.']],
      ['கவனிக்க', ['இது அரசின் அதிகாரப்பூர்வ சேவை அல்ல. நேரங்கள் தவறாக இருக்கலாம். முக்கியப் பயணத்திற்கு முன் உறுதிசெய்யுங்கள்.']],
    ],
  },
};

export default function RulesScreen({ onDone }: { onDone: () => void }) {
  const { i18n } = useTranslation();
  const words = TEXT[langOf(i18n.language)] ?? TEXT.en;
  const agree = () => {
    try {
      localStorage.setItem(KEY, 'yes');
    } catch {
      /* asked again next visit */
    }
    onDone();
  };
  return (
    <div className="mx-auto my-4 grid max-w-xl gap-4 rounded-3xl bg-white p-5 text-slate-900 shadow-xl">
      <h1 className="text-2xl font-bold text-brand-900">{words.title}</h1>
      <LanguageSwitch />
      <p className="rounded-2xl bg-brand-800 p-4 text-lg font-semibold text-white">🚌 {words.request}</p>
      {words.parts.map(([head, lines]) => (
        <section key={head}>
          <h2 className="text-lg font-bold text-brand-800">{head}</h2>
          <ul className="list-disc space-y-1 pl-5">
            {lines.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </section>
      ))}
      <Button onClick={agree}>{words.agree}</Button>
    </div>
  );
}
