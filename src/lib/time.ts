/** All bus times are Vellore local time (India Standard Time). Device clocks are not trusted. */
export const TZ = 'Asia/Kolkata';

const WEEKDAY: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export type IstNow = { minutes: number; weekday: number; dayKey: string };

export function parseHHMM(s: string): number | null {
  const m = TIME_RE.exec(s);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

export function formatHHMM(minutes: number): string {
  const x = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
}

function istParts(date: Date) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    weekday: 'short',
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: Number(get('hour')) % 24,
    minute: Number(get('minute')),
    weekday: WEEKDAY[get('weekday')] ?? 1,
  };
}

export function istNow(date: Date = new Date()): IstNow {
  const p = istParts(date);
  return {
    minutes: p.hour * 60 + p.minute,
    weekday: p.weekday,
    dayKey: `${p.year}-${p.month}-${p.day}`,
  };
}

export function runsOn(days: 'daily' | 'weekdays', weekday: number): boolean {
  return days === 'daily' || weekday <= 5;
}

export function formatIST(date: Date, lang: string): string {
  const locale = lang === 'ta' ? 'ta-IN' : lang === 'hi' ? 'hi-IN' : 'en-IN';
  return new Intl.DateTimeFormat(locale, {
    timeZone: TZ,
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

/** "5:30" + PM → "17:30". A 24-hour value such as "17:30" is kept as typed. */
export function from12(text: string, pm: boolean): string {
  const m = /^(\d{1,2})[:.]?(\d{2})$/.exec(text.trim());
  if (!m) return text;
  let h = Number(m[1]);
  if (h >= 1 && h <= 12) h = (h % 12) + (pm ? 12 : 0);
  return `${String(h).padStart(2, '0')}:${m[2]}`;
}

/** "17:30" → "5:30 PM". Anything else is returned unchanged. */
export function to12(hhmm: string): string {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm);
  if (!m) return hhmm;
  const h = Number(m[1]);
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? 'AM' : 'PM'}`;
}
