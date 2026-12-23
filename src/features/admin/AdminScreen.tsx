import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { collection, doc, getDocs, setDoc } from 'firebase/firestore';
import { useNav } from '../../app/nav';
import { useAuth } from '../../app/auth';
import { useData } from '../../app/data';
import { Button, Empty, Notice, Screen } from '../../components/ui';
import { db } from '../../lib/firebase';
import { adminRemoveReport, adminSetBlocked, listReports, type AdminReport } from '../../lib/reports';
import { listPendingPhotos, setPhotoStatus, type PendingPhoto } from '../../lib/photos';
import { publishLatestEstimates } from '../../lib/latest';
import { buildReportRows } from '../../lib/export';
import { downloadXlsx } from '../../lib/excel';
import { findRoute, pick, type Dataset } from '../../lib/derive';
import { istNow, formatIST } from '../../lib/time';
import { RouteSchema, StopSchema, TimingsSchema } from '../../schema/schema';
import { langOf } from '../../i18n';
import { adminRemoveCommunityBus, adminVerifyCommunityBus, listActiveCommunityBuses, type CommunityBus } from '../../lib/community';

const DAY = 24 * 60 * 60 * 1000;
type Tab = 'reports' | 'photos' | 'community' | 'timings' | 'data';

export default function AdminScreen() {
  const { t } = useTranslation();
  const { back } = useNav();
  const { isAdmin, ready } = useAuth();
  const { status, data } = useData();
  const [tab, setTab] = useState<Tab>('reports');

  if (!ready) {
    return (
      <Screen title={t('admin')} onBack={back}>
        <p className="text-lg">{t('loading')}</p>
      </Screen>
    );
  }
  if (!isAdmin) {
    return (
      <Screen title={t('admin')} onBack={back}>
        <Empty title={t('adminOnly')} />
      </Screen>
    );
  }
  if (status !== 'ready' || !data) {
    return (
      <Screen title={t('admin')} onBack={back}>
        <p className="text-lg">{t('loading')}</p>
      </Screen>
    );
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: 'reports', label: t('reportsTab') },
    { id: 'photos', label: t('photosTab') },
    { id: 'community', label: t('communityTab') },
    { id: 'timings', label: t('timingsTab') },
    { id: 'data', label: t('dataTab') },
  ];

  return (
    <Screen title={t('admin')} onBack={back}>
      <div className="grid grid-cols-2 gap-2" role="tablist">
        {tabs.map((x) => (
          <button
            key={x.id}
            type="button"
            role="tab"
            aria-selected={tab === x.id}
            onClick={() => setTab(x.id)}
            className={`min-h-[48px] rounded-xl px-2 text-lg font-semibold ${
              tab === x.id ? 'bg-brand-700 text-white' : 'border-2 border-brand-700 bg-white'
            }`}
          >
            {x.label}
          </button>
        ))}
      </div>
      {tab === 'reports' && <ReportsPanel ds={data} />}
      {tab === 'photos' && <PhotosPanel />}
      {tab === 'community' && <CommunityPanel />}
      {tab === 'timings' && <TimingsPanel ds={data} />}
      {tab === 'data' && <DataPanel ds={data} />}
    </Screen>
  );
}

function ReportsPanel({ ds }: { ds: Dataset }) {
  const { t, i18n } = useTranslation();
  const lang = langOf(i18n.language);
  const [from, setFrom] = useState(() => istNow(new Date(Date.now() - 7 * DAY)).dayKey);
  const [to, setTo] = useState(() => istNow().dayKey);
  const [rows, setRows] = useState<AdminReport[]>([]);
  const [userId, setUserId] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    setMsg('');
    try {
      setRows(await listReports(new Date(`${from}T00:00:00+05:30`), new Date(`${to}T23:59:59+05:30`)));
    } catch {
      setMsg(t('error'));
    }
  }, [from, to, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const routeName = (id: string) => {
    const r = findRoute(ds, id);
    return r ? pick(r.name, lang) : id;
  };
  const stopName = (routeId: string, stopId: string) => {
    const s = findRoute(ds, routeId)?.stops.find((x) => x.stopId === stopId);
    return s ? pick(s.name, lang) : stopId;
  };

  const remove = async (id: string) => {
    try {
      await adminRemoveReport(id);
      setRows((rs) => rs.map((r) => (r.id === id ? { ...r, status: 'removed' } : r)));
    } catch {
      setMsg(t('failed'));
    }
  };

  const block = async (uid: string, blocked: boolean) => {
    if (!uid) return;
    try {
      await adminSetBlocked(uid, blocked);
      setMsg(t('done'));
    } catch {
      setMsg(t('failed'));
    }
  };

  const exportExcel = async () => {
    setMsg('');
    try {
      const rowsOut = buildReportRows(rows, { route: routeName, stop: stopName });
      await downloadXlsx(rowsOut, 'Reports', `namma-perundhu-${from}_to_${to}.xlsx`);
    } catch {
      setMsg(t('failed'));
    }
  };

  return (
    <section className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <label className="text-base font-semibold">
          {t('from')}
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="mt-1 min-h-[48px] w-full rounded-xl border-2 border-brand-700 px-2" />
        </label>
        <label className="text-base font-semibold">
          {t('to')}
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="mt-1 min-h-[48px] w-full rounded-xl border-2 border-brand-700 px-2" />
        </label>
      </div>
      <Button onClick={() => void load()}>↻ {t('retry')}</Button>
      <Button variant="accent" onClick={() => void exportExcel()} disabled={rows.length === 0}>
        ⬇ {t('exportExcel')}
      </Button>
      {msg && <Notice>{msg}</Notice>}

      {rows.length === 0 ? (
        <Empty title={t('noReports')} />
      ) : (
        <ul className="space-y-3">
          {rows.map((r) => (
            <li key={r.id} className="rounded-xl bg-white p-4 shadow-sm">
              <p className="font-semibold">
                {r.createdAt ? formatIST(r.createdAt, lang) : '—'} · {routeName(r.routeId)}
              </p>
              <p className="text-base">{stopName(r.routeId, r.stopId)}</p>
              <p className="text-sm text-slate-700">
                {r.tripId ?? '—'} · {r.status}
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {r.status === 'valid' && (
                  <Button variant="secondary" onClick={() => void remove(r.id)}>
                    {t('remove')}
                  </Button>
                )}
                <Button variant="secondary" onClick={() => void block(r.uid, true)}>
                  {t('block')}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="space-y-2 rounded-xl border-2 border-brand-700 bg-white p-4">
        <label className="block text-base font-semibold" htmlFor="uid-input">
          {t('userId')}
        </label>
        <input
          id="uid-input"
          value={userId}
          onChange={(e) => setUserId(e.target.value.trim())}
          className="min-h-[48px] w-full rounded-xl border-2 border-brand-700 px-3"
        />
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={() => void block(userId, true)}>
            {t('block')}
          </Button>
          <Button variant="secondary" onClick={() => void block(userId, false)}>
            {t('unblock')}
          </Button>
        </div>
      </div>
    </section>
  );
}

function PhotosPanel() {
  const { t } = useTranslation();
  const [items, setItems] = useState<PendingPhoto[]>([]);
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    try {
      setItems(await listPendingPhotos());
    } catch {
      setMsg(t('error'));
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const decide = async (id: string, status: 'approved' | 'rejected') => {
    try {
      await setPhotoStatus(id, status);
      setItems((xs) => xs.filter((x) => x.id !== id));
    } catch {
      setMsg(t('failed'));
    }
  };

  return (
    <section className="space-y-4">
      <h2 className="text-lg font-bold">{t('pendingPhotos')}</h2>
      {msg && <Notice>{msg}</Notice>}
      {items.length === 0 && <Empty title={t('noPending')} />}
      {items.map((p) => (
        <div key={p.id} className="space-y-2 rounded-xl bg-white p-3 shadow-sm">
          <img src={p.url} alt="" className="w-full rounded-lg" loading="lazy" />
          <div className="grid grid-cols-2 gap-2">
            <Button onClick={() => void decide(p.id, 'approved')}>{t('approve')}</Button>
            <Button variant="secondary" onClick={() => void decide(p.id, 'rejected')}>
              {t('reject')}
            </Button>
          </div>
        </div>
      ))}
    </section>
  );
}

function TimingsPanel({ ds }: { ds: Dataset }) {
  const { t } = useTranslation();
  const [out, setOut] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    try {
      const res = await publishLatestEstimates(ds.routes);
      setOut(res.map((r) => `${r.routeId}: ${r.reports} reports, ${r.trips} trips adjusted`));
    } catch {
      setOut([t('failed')]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-4">
      <p className="text-lg">{t('updateTimingsHelp')}</p>
      <Button onClick={() => void run()} disabled={busy}>
        ⟳ {t('updateTimings')}
      </Button>
      {out.length > 0 && (
        <ul className="list-disc space-y-1 pl-6 text-base">
          {out.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

function DataPanel({ ds }: { ds: Dataset }) {
  const { t } = useTranslation();
  const routesJson = JSON.stringify(ds.routes.map(({ id, ...r }) => ({ id, ...r })), null, 2);
  const timingsJson = JSON.stringify(
    Object.entries(ds.timings).map(([routeId, tm]) => ({ routeId, ...tm })),
    null,
    2,
  );
  const [stopsJson, setStopsJson] = useState('[]');

  useEffect(() => {
    getDocs(collection(db, 'stops'))
      .then((snap) =>
        setStopsJson(JSON.stringify(snap.docs.map((d) => ({ id: d.id, ...d.data() })), null, 2)),
      )
      .catch(() => undefined);
  }, []);

  const saveRoutes = async (v: unknown): Promise<string> => {
    if (!Array.isArray(v)) return t('jsonError');
    let n = 0;
    for (const item of v as Array<Record<string, unknown>>) {
      const { id, ...rest } = item;
      if (typeof id !== 'string') return `${t('invalid')}: id`;
      const parsed = RouteSchema.safeParse(rest);
      if (!parsed.success) return `${t('invalid')}: ${parsed.error.issues[0]?.message ?? id}`;
      await setDoc(doc(db, 'routes', id), parsed.data);
      n++;
    }
    return `${t('saved')} (${n})`;
  };

  const saveStops = async (v: unknown): Promise<string> => {
    if (!Array.isArray(v)) return t('jsonError');
    let n = 0;
    for (const item of v as Array<Record<string, unknown>>) {
      const { id, ...rest } = item;
      if (typeof id !== 'string') return `${t('invalid')}: id`;
      const parsed = StopSchema.safeParse(rest);
      if (!parsed.success) return `${t('invalid')}: ${parsed.error.issues[0]?.message ?? id}`;
      await setDoc(doc(db, 'stops', id), parsed.data);
      n++;
    }
    return `${t('saved')} (${n})`;
  };

  const saveTimings = async (v: unknown): Promise<string> => {
    if (!Array.isArray(v)) return t('jsonError');
    let n = 0;
    for (const item of v as Array<Record<string, unknown>>) {
      const { routeId, ...rest } = item;
      if (typeof routeId !== 'string') return `${t('invalid')}: routeId`;
      const parsed = TimingsSchema.safeParse(rest);
      if (!parsed.success) return `${t('invalid')}: ${parsed.error.issues[0]?.message ?? routeId}`;
      await setDoc(doc(db, 'timings', routeId), parsed.data);
      n++;
    }
    return `${t('saved')} (${n})`;
  };

  return (
    <section className="space-y-6">
      <JsonEditor title="Routes" initial={routesJson} onSave={saveRoutes} />
      <JsonEditor title="Stops" initial={stopsJson} onSave={saveStops} />
      <JsonEditor title="Timings" initial={timingsJson} onSave={saveTimings} />
    </section>
  );
}

function JsonEditor({
  title,
  initial,
  onSave,
}: {
  title: string;
  initial: string;
  onSave: (v: unknown) => Promise<string>;
}) {
  const { t } = useTranslation();
  const [text, setText] = useState(initial);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    setText(initial);
  }, [initial]);

  const save = async () => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      setMsg(t('jsonError'));
      return;
    }
    setMsg('…');
    try {
      setMsg(await onSave(parsed));
    } catch {
      setMsg(t('failed'));
    }
  };

  return (
    <div className="space-y-2">
      <h2 className="text-lg font-bold">{title}</h2>
      <textarea
        aria-label={title}
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={10}
        spellCheck={false}
        className="w-full rounded-xl border-2 border-brand-700 bg-white p-3 font-mono text-sm"
      />
      <Button onClick={() => void save()}>{t('save')}</Button>
      {msg && <Notice>{msg}</Notice>}
    </div>
  );
}

function CommunityPanel() {
  const { t } = useTranslation();
  const [items, setItems] = useState<CommunityBus[]>([]);
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    try {
      setItems(await listActiveCommunityBuses());
    } catch {
      setMsg(t('error'));
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const verify = async (c: CommunityBus) => {
    try {
      await adminVerifyCommunityBus(c.id, Boolean(c.photoUrl));
      setItems((xs) =>
        xs.map((x) => (x.id === c.id ? { ...x, verified: true, photoStatus: c.photoUrl ? 'approved' : x.photoStatus } : x)),
      );
    } catch {
      setMsg(t('failed'));
    }
  };

  const remove = async (id: string) => {
    try {
      await adminRemoveCommunityBus(id);
      setItems((xs) => xs.filter((x) => x.id !== id));
    } catch {
      setMsg(t('failed'));
    }
  };

  return (
    <section className="space-y-4">
      {msg && <Notice>{msg}</Notice>}
      {items.length === 0 && <Empty title={t('noCommunity')} />}
      {items.map((c) => (
        <div key={c.id} className="space-y-2 rounded-xl bg-white p-4 shadow-sm">
          <p className="text-lg font-bold">
            {c.busNumber} · {c.busName}
          </p>
          <p className="text-base">
            {c.fromText} → {c.toText} · {c.departure} · {c.days === 'daily' ? t('daily') : t('weekdays')}
          </p>
          {c.verified && <p className="text-sm font-semibold text-slate-700">{t('verifiedNote')}</p>}
          {c.photoUrl && <img src={c.photoUrl} alt="" loading="lazy" className="w-full rounded-lg" />}
          <div className="grid grid-cols-2 gap-2">
            {!c.verified && <Button onClick={() => void verify(c)}>{t('verifyBus')}</Button>}
            <Button variant="secondary" onClick={() => void remove(c.id)}>
              {t('removeBus')}
            </Button>
          </div>
        </div>
      ))}
    </section>
  );
}
