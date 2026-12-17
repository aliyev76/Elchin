'use client';
import { useEffect, useState } from 'react';
import { Calculator, Info, Check } from 'lucide-react';
import { api, useApi } from '@/components/api';
import { Badge, Button, Callout, Card, Field, Input, PageHeader, Select, Spinner, useToast } from '@/components/ui';
import { fmtAZN } from '@/lib/constants';

const FIELDS: [string, string, string][] = [
  ['materials', 'Xammal (partiya üçün, ₼)', 'Un, şəkər, bal, parça…'],
  ['packaging', 'Qablaşdırma (₼)', 'Qutu, etiket, lent'],
  ['labor_hours', 'Sərf olunan vaxt (saat)', 'Partiyanın hazırlanması'],
  ['hourly_rate', 'Bir saatınızın dəyəri (₼)', 'Özünüzə ödəmək istədiyiniz məbləğ'],
  ['energy', 'Enerji (qaz, işıq, ₼)', ''],
  ['transport', 'Nəqliyyat (₼)', ''],
  ['overhead', 'Digər (icarə payı, avadanlıq köhnəlməsi, ₼)', ''],
];

export default function PricingPage() {
  const toast = useToast();
  const { data: prods } = useApi<any>('/products?mine=1');
  const [pid, setPid] = useState('');
  const [f, setF] = useState<any>({ batch_qty: 10, materials: 95, packaging: 12, labor_hours: 6, hourly_rate: 5, energy: 8, transport: 5, overhead: 6, margin_pct: 30 });
  const [r, setR] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const product = prods?.items?.find((p: any) => String(p.id) === pid);
  useEffect(() => { if (prods?.items?.length && !pid) setPid(String(prods.items[0].id)); }, [prods, pid]);

  const calc = async () => {
    setBusy(true);
    try { setR(await api('/pricing', { body: { ...f, item_key: product?.item_key, unit: product?.unit } })); } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); }
  };
  useEffect(() => { const t = setTimeout(calc, 350); return () => clearTimeout(t); /* eslint-disable-next-line */ }, [f, pid]);

  const apply = async () => {
    if (!product || !r) return;
    await api(`/products/${product.id}`, { method: 'PATCH', body: { price: r.recommended } });
    toast(`“${product.name}” qiyməti ${fmtAZN(r.recommended, 2)} olaraq yeniləndi`);
  };
  const m = r?.market;
  const vals = m ? [Number(m.min), Number(m.max), r.recommended, Number(product?.price ?? m.median)] : [0, 1];
  const lo = Math.min(...vals) * 0.9, hi = Math.max(...vals) * 1.08;
  const pos = (v: number) => `${Math.max(0, Math.min(100, ((v - lo) / Math.max(0.01, hi - lo)) * 100))}%`;

  return (
    <div className="space-y-6">
      <PageHeader title="Qiymət kalkulyatoru" subtitle="Maya dəyərini hesablayın və bazara uyğun satış qiyməti tapın — AI Qiymət analitiki" icon={<Calculator className="h-5 w-5" />} />
      <div className="grid xl:grid-cols-[1fr_1.1fr] gap-6">
        <Card title="Xərcləriniz" subtitle="Bir partiya üçün">
          <div className="grid gap-4">
            <div className="grid grid-cols-[1fr_140px] gap-3">
              <Field label="Məhsul"><Select value={pid} onChange={(e) => setPid(e.target.value)}>{(prods?.items ?? []).map((p: any) => <option key={p.id} value={p.id}>{p.name} ({p.price} ₼/{p.unit})</option>)}<option value="">Başqa məhsul</option></Select></Field>
              <Field label={`Partiya (${product?.unit ?? 'vahid'})`}><Input type="number" min={1} value={f.batch_qty} onChange={(e) => setF({ ...f, batch_qty: e.target.value })} /></Field>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              {FIELDS.map(([k, l, h]) => <Field key={k} label={l} hint={h || undefined}><Input type="number" min={0} step="0.1" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></Field>)}
            </div>
            <Field label={`İstədiyiniz gəlir marjası: ${f.margin_pct}%`}>
              <input type="range" min={0} max={100} step={5} value={f.margin_pct} onChange={(e) => setF({ ...f, margin_pct: Number(e.target.value) })} className="w-full accent-brand" />
            </Field>
          </div>
        </Card>
        <div className="space-y-6">
          {!r ? <Spinner /> : (
            <>
              <div className="card p-6">
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-xl bg-brand-50 p-4"><p className="text-xs text-ink-muted">Maya dəyəri</p><p className="text-2xl font-bold tabular-nums">{fmtAZN(r.unit_cost, 2)}</p></div>
                  <div className="rounded-xl bg-brand-50 p-4"><p className="text-xs text-ink-muted">Minimum (zərərsiz)</p><p className="text-2xl font-bold tabular-nums">{fmtAZN(r.min_price, 2)}</p></div>
                  <div className="rounded-xl bg-brand text-white p-4"><p className="text-xs text-white/80">Tövsiyə olunan</p><p className="text-2xl font-bold tabular-nums">{fmtAZN(r.recommended, 2)}</p></div>
                </div>
                <p className="text-sm text-ink-muted mt-3 text-center">Tövsiyə diapazonu: {fmtAZN(r.range[0], 2)} – {fmtAZN(r.range[1], 2)} · vahid başına qazanc {fmtAZN(r.margin_per_unit, 2)}</p>
                {product && Number(product.price) < r.unit_cost && <Callout tone="red" title="Zərərinə satırsınız">Hazırkı qiymətiniz ({fmtAZN(product.price, 2)}) maya dəyərindən aşağıdır.</Callout>}
                {product && <Button onClick={apply} className="w-full mt-4" icon={<Check className="h-4 w-4" />}>“{product.name}” qiymətini {fmtAZN(r.recommended, 2)} et</Button>}
              </div>
              <Card title="Bazar müqayisəsi" action={<Badge tone={r.confidence === 'yüksək' ? 'green' : r.confidence === 'orta' ? 'blue' : 'amber'}>Etibarlılıq: {r.confidence}</Badge>}>
                {m ? (
                  <>
                    <div className="relative h-14 mt-4">
                      <div className="absolute top-5 h-3 rounded-full bg-brand-100" style={{ left: pos(Number(m.min)), width: `calc(${pos(Number(m.max))} - ${pos(Number(m.min))})` }} />
                      <div className="absolute top-3 h-7 w-0.5 bg-ink" style={{ left: pos(Number(m.median)) }} title="Median" />
                      <span className="absolute -top-1 text-[11px] -translate-x-1/2 text-ink-muted" style={{ left: pos(Number(m.median)) }}>median {m.median}</span>
                      <div className="absolute top-4 h-5 w-5 -translate-x-1/2 rounded-full bg-brand border-2 border-white shadow" style={{ left: pos(r.recommended) }} title="Tövsiyə" />
                      {product && <div className="absolute top-4 h-5 w-5 -translate-x-1/2 rounded-full bg-amber-400 border-2 border-white shadow" style={{ left: pos(Number(product.price)) }} title="Sizin qiymət" />}
                    </div>
                    <div className="flex flex-wrap gap-4 text-xs text-ink-muted mt-1">
                      <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-brand" />Tövsiyə</span>
                      {product && <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-amber-400" />Hazırkı qiymətiniz</span>}
                      <span className="flex items-center gap-1"><span className="h-2 w-5 rounded-full bg-brand-100" />Bazar diapazonu ({m.min}–{m.max} ₼)</span>
                    </div>
                  </>
                ) : <p className="text-sm text-ink-muted">Bu məhsul üzrə bazar məlumatı yoxdur.</p>}
                <Callout title="AI şərhi">{r.note}</Callout>
                <p className="text-xs text-ink-muted mt-3 flex items-center gap-1"><Info className="h-3.5 w-3.5" />{r.confidence_basis}. Hesablamalar ayrıca hesablama modulunda aparılır.</p>
              </Card>
              <Card title="Xərc strukturu (partiya)">
                <div className="space-y-2">
                  {Object.entries({ materials: 'Xammal', packaging: 'Qablaşdırma', labor: 'Əmək', energy: 'Enerji', transport: 'Nəqliyyat', overhead: 'Digər' }).map(([k, l]) => (
                    <div key={k} className="flex items-center gap-3 text-sm">
                      <span className="w-24">{l}</span>
                      <div className="flex-1 h-2 rounded-full bg-brand-50"><div className="h-full rounded-full bg-brand" style={{ width: `${(Number(r.breakdown[k]) / Math.max(1, r.breakdown.total)) * 100}%` }} /></div>
                      <span className="w-20 text-right tabular-nums">{fmtAZN(r.breakdown[k], 2)}</span>
                    </div>
                  ))}
                  <div className="flex justify-between font-semibold text-sm pt-2 border-t border-line"><span>Cəmi</span><span>{fmtAZN(r.breakdown.total, 2)}</span></div>
                </div>
              </Card>
            </>
          )}
          {busy && <p className="text-xs text-ink-muted">Hesablanır…</p>}
        </div>
      </div>
    </div>
  );
}
