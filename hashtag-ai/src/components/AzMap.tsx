'use client';
import { useEffect, useMemo, useState } from 'react';
import { geoMercator, geoPath } from 'd3-geo';
import type { FeatureCollection, Feature } from 'geojson';
import { MapPin, TrendingUp, Users, Lightbulb, Table2, Map as MapIcon, Download } from 'lucide-react';
import { useApi } from './api';
import { Badge, Select, Spinner, cx } from './ui';
import { SECTORS, fmtAZN } from '@/lib/constants';

type Region = {
  id: number; code: string; name: string; econ_region: string; entrepreneurs: number | null; entrepreneurs_label: string; self_employed: number | null; demand: number; orders: number;
  supply_index: number; supply_level: string; demand_level: string; gap: number; recommendation: string; top_sectors: { sector: string; n: number | null }[]; top_demand: { sector: string; index: number; trend: string }[]; turnover?: number;
};

const METRICS = {
  demand: { label: 'Tələbat indeksi', get: (r: Region) => r.demand ?? 0, max: 100 },
  supply: { label: 'Təklif (sahibkar sıxlığı)', get: (r: Region) => r.supply_index, max: 100 },
  gap: { label: 'Bazar boşluğu (tələbat − təklif)', get: (r: Region) => Math.max(0, r.gap), max: 100 },
} as const;
type MetricKey = keyof typeof METRICS;

// Ardıcıl mavi şkala (açıqdan tünd maviyə)
const SCALE = ['#EEF4FF', '#D6E4FC', '#B3CCF6', '#86ACEB', '#5788DC', '#2F66C8', '#1451BA', '#0E3577'];
const colorFor = (v: number, max: number) => SCALE[Math.max(0, Math.min(SCALE.length - 1, Math.floor((v / Math.max(1, max)) * (SCALE.length - 0.001))))];

export default function AzMap({ detailed = false, compact = false }: { detailed?: boolean; compact?: boolean }) {
  const [geo, setGeo] = useState<FeatureCollection | null>(null);
  const [sector, setSector] = useState('');
  const [metric, setMetric] = useState<MetricKey>('demand');
  const [hover, setHover] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>('SA');
  const [view, setView] = useState<'map' | 'table'>('map');
  const { data, loading } = useApi<{ regions: Region[]; synthetic_note: string; detailed: boolean }>(`/map?${new URLSearchParams({ ...(sector ? { sector } : {}), ...(detailed ? { detailed: '1' } : {}) })}`);

  useEffect(() => {
    fetch('/geo/az.geojson').then((r) => r.json()).then(setGeo);
  }, []);

  const W = 820, H = 560;
  const path = useMemo(() => {
    if (!geo) return null;
    const proj = geoMercator().fitExtent([[12, 12], [W - 12, H - 12]], geo);
    return geoPath(proj);
  }, [geo]);

  const byCode = useMemo(() => new Map((data?.regions ?? []).map((r) => [r.code, r])), [data]);
  const active = hover ?? selected;
  const region = active ? byCode.get(active) : null;
  const m = METRICS[metric];

  // Üzərinə gəlinən rayon ən sonda çəkilir ki, qabardıqda qonşuların üstündə görünsün
  const features = useMemo(() => {
    if (!geo) return [];
    const f = [...geo.features] as Feature[];
    return f.sort((a, b) => Number((a.properties as any).code === hover) - Number((b.properties as any).code === hover));
  }, [geo, hover]);

  return (
    <div className={cx('grid gap-5', compact ? 'lg:grid-cols-[1fr_300px]' : 'lg:grid-cols-[1fr_340px]')}>
      <div className="card p-4 sm:p-5 min-w-0">
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <Select value={sector} onChange={(e) => setSector(e.target.value)} className="!h-10 !w-auto text-sm" aria-label="Fəaliyyət sahəsi">
            <option value="">Bütün sahələr</option>
            {SECTORS.map((s) => <option key={s.key} value={s.key}>{s.name}</option>)}
          </Select>
          <Select value={metric} onChange={(e) => setMetric(e.target.value as MetricKey)} className="!h-10 !w-auto text-sm" aria-label="Göstərici">
            {Object.entries(METRICS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </Select>
          <div className="ml-auto flex gap-1 rounded-xl bg-brand-50 p-1">
            <button onClick={() => setView('map')} className={cx('h-8 px-3 rounded-lg text-sm inline-flex items-center gap-1.5', view === 'map' ? 'bg-white text-brand shadow-sm' : 'text-ink-soft')}><MapIcon className="h-4 w-4" />Xəritə</button>
            <button onClick={() => setView('table')} className={cx('h-8 px-3 rounded-lg text-sm inline-flex items-center gap-1.5', view === 'table' ? 'bg-white text-brand shadow-sm' : 'text-ink-soft')}><Table2 className="h-4 w-4" />Cədvəl</button>
          </div>
        </div>
        {view === 'map' ? (
          !geo || !path || loading ? <Spinner label="Xəritə yüklənir…" /> : (
            <>
              <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto select-none" role="img" aria-label="Azərbaycan rayonları üzrə interaktiv tələbat xəritəsi" onMouseLeave={() => setHover(null)}>
                {features.map((f, i) => {
                  const code = (f.properties as any).code as string;
                  const r = byCode.get(code);
                  const v = r ? m.get(r) : 0;
                  const isHover = hover === code;
                  const isSel = selected === code;
                  return (
                    <path key={`${code}-${i}`} d={path(f) ?? ''} className={cx('az-region', isHover && 'is-hover')}
                      fill={colorFor(v, m.max)} stroke={isSel && !isHover ? '#112F52' : '#FFFFFF'} strokeWidth={isSel && !isHover ? 1.6 : 0.8}
                      onMouseEnter={() => setHover(code)} onFocus={() => setHover(code)} onBlur={() => setHover(null)}
                      onClick={() => setSelected(code)} tabIndex={0} aria-label={(f.properties as any).name}
                      onKeyDown={(e) => e.key === 'Enter' && setSelected(code)}>
                      <title>{(f.properties as any).name}</title>
                    </path>
                  );
                })}
              </svg>
              <div className="flex flex-wrap items-center justify-between gap-3 mt-2">
                <div className="flex items-center gap-2 text-xs text-ink-muted">
                  <span>Aşağı</span>
                  <div className="flex">{SCALE.map((c) => <span key={c} className="h-2.5 w-6 first:rounded-l last:rounded-r" style={{ background: c }} />)}</div>
                  <span>Yüksək</span>
                  <span className="ml-1">· {m.label}</span>
                </div>
                <span className="text-xs text-ink-muted">Rayonun üzərinə gəlin və ya klikləyin</span>
              </div>
            </>
          )
        ) : (
          <div className="overflow-x-auto max-h-[560px]">
            <table className="table">
              <thead><tr><th>Rayon</th><th>Sahibkar</th><th>Tələbat</th><th>Təklif</th><th>AI tövsiyəsi</th></tr></thead>
              <tbody>
                {[...(data?.regions ?? [])].sort((a, b) => b.gap - a.gap).map((r) => (
                  <tr key={r.id} className="cursor-pointer hover:bg-brand-50/50" onClick={() => { setSelected(r.code); setView('map'); }}>
                    <td className="font-medium">{r.name}</td><td>{r.entrepreneurs_label}</td><td>{r.demand_level} ({r.demand})</td><td>{r.supply_level}</td><td>{r.recommendation}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data?.synthetic_note && <p className="text-xs text-ink-muted mt-3">{data.synthetic_note}</p>}
      </div>

      <aside className="card p-5 h-fit lg:sticky lg:top-4" aria-live="polite">
        {!region ? <p className="text-sm text-ink-muted">Statistikaya baxmaq üçün rayon seçin.</p> : (
          <div>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs uppercase tracking-wide text-ink-muted">{region.econ_region}</p>
                <h3 className="text-xl font-bold flex items-center gap-1.5 mt-0.5"><MapPin className="h-5 w-5 text-brand" />{region.name}</h3>
              </div>
              <Badge tone={region.gap > 15 ? 'green' : region.gap < -25 ? 'amber' : 'blue'}>{region.recommendation}</Badge>
            </div>
            <div className="grid grid-cols-2 gap-3 mt-4">
              <div className="rounded-xl bg-brand-50 p-3"><p className="text-xs text-ink-muted flex items-center gap-1"><Users className="h-3.5 w-3.5" />Sahibkarlar</p><p className="text-xl font-bold">{region.entrepreneurs_label}</p></div>
              <div className="rounded-xl bg-brand-50 p-3"><p className="text-xs text-ink-muted flex items-center gap-1"><TrendingUp className="h-3.5 w-3.5" />Tələbat</p><p className="text-xl font-bold">{region.demand}<span className="text-sm font-medium text-ink-muted">/100</span></p></div>
              <div className="rounded-xl bg-brand-50 p-3"><p className="text-xs text-ink-muted">Təklif səviyyəsi</p><p className="font-semibold">{region.supply_level}</p></div>
              <div className="rounded-xl bg-brand-50 p-3"><p className="text-xs text-ink-muted">Aktiv sifarişlər</p><p className="font-semibold">{region.orders}</p></div>
            </div>
            <div className="mt-4">
              <p className="text-sm font-semibold mb-2">Tələbatı ən yüksək sahələr</p>
              {region.top_demand.map((d) => (
                <div key={d.sector} className="mb-2">
                  <div className="flex justify-between text-sm"><span>{d.sector}</span><span className="text-ink-muted">{d.index} · {d.trend}</span></div>
                  <div className="h-1.5 rounded-full bg-brand-50 mt-1"><div className="h-full rounded-full bg-brand" style={{ width: `${d.index}%` }} /></div>
                </div>
              ))}
            </div>
            {region.top_sectors.length > 0 && (
              <div className="mt-4">
                <p className="text-sm font-semibold mb-1.5">Platformada fəal sahələr</p>
                <div className="flex flex-wrap gap-1.5">{region.top_sectors.map((s) => <Badge key={s.sector} tone="gray">{s.sector}{s.n !== null ? ` · ${s.n}` : ''}</Badge>)}</div>
              </div>
            )}
            {detailed && region.turnover !== undefined && <p className="text-sm mt-4">Platforma dövriyyəsi: <b>{fmtAZN(region.turnover)}</b> · Özünüməşğul: <b>{region.self_employed ?? '—'}</b></p>}
            <div className="mt-4 rounded-xl border border-brand-200 bg-white p-3 text-sm flex gap-2">
              <Lightbulb className="h-5 w-5 text-brand shrink-0" />
              <span>
                <b>AI tövsiyəsi:</b>{' '}
                {region.gap > 35 ? `${region.top_demand[0]?.sector ?? 'Bu sahə'} üzrə tələbat təklifi xeyli üstələyir — yeni özünüməşğulluq layihələri üçün prioritet rayon.` :
                  region.gap > 15 ? 'Tələbat artır, mövcud sahibkarların gücünü artırmaq sərfəlidir.' :
                  region.gap < -25 ? 'Rəqabət yüksəkdir — ixtisaslaşma və ya qonşu rayonlara satış tövsiyə olunur.' : 'Bazar balanslıdır; keyfiyyət və marketinqlə fərqlənmək vacibdir.'}
              </span>
            </div>
            {detailed && <a href="/api/admin/export?type=regions" className="mt-3 inline-flex items-center gap-1.5 text-sm link"><Download className="h-4 w-4" />Regional təhlili ixrac et (CSV)</a>}
          </div>
        )}
      </aside>
    </div>
  );
}
