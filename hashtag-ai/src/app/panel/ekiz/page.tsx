'use client';
import { useEffect, useState } from 'react';
import { Copy, Save, Trash2, Lightbulb, Info } from 'lucide-react';
import { api, useApi } from '@/components/api';
import { Badge, Button, Callout, Card, Field, Input, PageHeader, Spinner, Table, useToast, cx } from '@/components/ui';
import { CashflowChart } from '@/components/charts';
import { fmtAZN, fmtDate } from '@/lib/constants';

const PRESETS = [
  { name: 'İkinci avadanlıq almaq', investment: 1500, capacity_increase_pct: 50, demand_capture_pct: 70, extra_monthly_cost: 40, price_change_pct: 0 },
  { name: 'Qiyməti 10% artırmaq', investment: 0, capacity_increase_pct: 0, demand_capture_pct: 0, extra_monthly_cost: 0, price_change_pct: 10 },
  { name: 'Köməkçi işçi götürmək', investment: 0, capacity_increase_pct: 60, demand_capture_pct: 60, extra_monthly_cost: 350, price_change_pct: 0 },
];

export default function TwinPage() {
  const toast = useToast();
  const { data, reload } = useApi<any>('/twin');
  const [inp, setInp] = useState<any>({ ...PRESETS[0] });
  const [res, setRes] = useState<any>(null);
  const run = async (save = false) => {
    try {
      const r = await api('/twin', { body: { ...inp, save, name: inp.name } });
      setRes(r);
      if (save) { toast('Ssenari yadda saxlanıldı'); reload(); }
    } catch (e: any) { toast(e.message, 'error'); }
  };
  useEffect(() => { const t = setTimeout(() => run(false), 300); return () => clearTimeout(t); /* eslint-disable-next-line */ }, [inp]);
  const del = async (id: number) => { await api(`/twin/${id}`, { method: 'DELETE' }); reload(); };
  if (!data) return <Spinner />;
  const b = data.baseline;
  const F = (k: string, l: string, h?: string, step = 1) => <Field label={l} hint={h}><Input type="number" step={step} value={inp[k]} onChange={(e) => setInp({ ...inp, [k]: e.target.value })} /></Field>;
  return (
    <div className="space-y-6">
      <PageHeader title="AI Business Twin" subtitle="Biznesinizin rəqəmsal əkizi — pul xərcləməzdən əvvəl qərarın nəticəsini simulyasiya edin" icon={<Copy className="h-5 w-5" />} />
      <Card title="Hazırkı vəziyyət (son 3 ayın ortalaması)">
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="rounded-xl bg-brand-50 p-4"><p className="text-xs text-ink-muted">Aylıq satış</p><p className="text-xl font-bold">{fmtAZN(b.revenue)}</p></div>
          <div className="rounded-xl bg-brand-50 p-4"><p className="text-xs text-ink-muted">Aylıq xərc</p><p className="text-xl font-bold">{fmtAZN(b.cost)}</p></div>
          <div className="rounded-xl bg-brand-50 p-4"><p className="text-xs text-ink-muted">Aylıq qazanc</p><p className="text-xl font-bold">{fmtAZN(b.profit)}</p></div>
        </div>
      </Card>
      <div className="grid xl:grid-cols-[380px_1fr] gap-6">
        <Card title="Sual verin">
          <div className="flex flex-wrap gap-2 mb-4">{PRESETS.map((p) => <button key={p.name} onClick={() => setInp({ ...p })} className={cx('rounded-full border px-3 py-1 text-sm', inp.name === p.name ? 'border-brand bg-brand-50 text-brand' : 'border-line hover:border-brand')}>{p.name}</button>)}</div>
          <div className="grid gap-3">
            <Field label="Ssenarinin adı"><Input value={inp.name} onChange={(e) => setInp({ ...inp, name: e.target.value })} /></Field>
            {F('investment', 'Birdəfəlik investisiya (₼)')}
            <div className="grid grid-cols-2 gap-3">{F('capacity_increase_pct', 'İstehsal gücü artımı (%)')}{F('demand_capture_pct', 'Əlavə gücün satıla bilən payı (%)', 'Bazar nə qədərini alacaq?')}</div>
            <div className="grid grid-cols-2 gap-3">{F('extra_monthly_cost', 'Əlavə aylıq xərc (₼)')}{F('price_change_pct', 'Qiymət dəyişikliyi (%)')}</div>
            <Button variant="secondary" icon={<Save className="h-4 w-4" />} onClick={() => run(true)}>Ssenarini yadda saxla</Button>
          </div>
        </Card>
        <div className="space-y-6">
          {!res ? <Spinner /> : (
            <>
              <Callout tone={res.scenarios[1].payback_months && res.scenarios[1].payback_months <= 12 ? 'green' : 'amber'} icon={<Lightbulb className="h-5 w-5 shrink-0" />} title="AI qiymətləndirməsi">{res.verdict}</Callout>
              <Card pad={false}>
                <Table>
                  <thead><tr><th>Göstərici</th><th>Hazırkı</th>{res.scenarios.map((s: any) => <th key={s.key} className={s.key === 'real' ? '!text-brand' : ''}>{s.label}</th>)}</tr></thead>
                  <tbody>
                    <tr><td>Aylıq satış</td><td>{fmtAZN(b.revenue)}</td>{res.scenarios.map((s: any) => <td key={s.key}>{fmtAZN(s.revenue)}</td>)}</tr>
                    <tr><td>Aylıq xərc</td><td>{fmtAZN(b.cost)}</td>{res.scenarios.map((s: any) => <td key={s.key}>{fmtAZN(s.cost)}</td>)}</tr>
                    <tr><td>Aylıq qazanc</td><td>{fmtAZN(b.profit)}</td>{res.scenarios.map((s: any) => <td key={s.key} className="font-semibold">{fmtAZN(s.profit)}</td>)}</tr>
                    <tr><td>Əlavə qazanc</td><td>—</td>{res.scenarios.map((s: any) => <td key={s.key} className={s.extra_profit >= 0 ? 'text-emerald-700 font-semibold' : 'text-red-600 font-semibold'}>{s.extra_profit >= 0 ? '+' : ''}{fmtAZN(s.extra_profit)}</td>)}</tr>
                    <tr><td>İnvestisiya</td><td>—</td>{res.scenarios.map((s: any) => <td key={s.key}>{fmtAZN(inp.investment)}</td>)}</tr>
                    <tr><td>Özünüödəmə müddəti</td><td>—</td>{res.scenarios.map((s: any) => <td key={s.key}><Badge tone={s.payback_months && s.payback_months <= 12 ? 'green' : 'amber'}>{s.payback_months ? `${s.payback_months} ay` : 'ödəmir'}</Badge></td>)}</tr>
                  </tbody>
                </Table>
              </Card>
              <Card title="12 aylıq məcmu nəticə" subtitle="İnvestisiya çıxıldıqdan sonra; qırmızı xətt — özünüödəmə nöqtəsi"><CashflowChart scenarios={res.scenarios} /></Card>
              <p className="text-xs text-ink-muted flex gap-1.5"><Info className="h-4 w-4 shrink-0" />Bu, fərziyyələrə əsaslanan simulyasiyadır: pessimist ssenaridə əlavə tələbatın 50%-i, real ssenaridə 80%-i, optimist ssenaridə 110%-i reallaşır. Qiymət artımı satış həcmini qismən azaldır.</p>
            </>
          )}
        </div>
      </div>
      {data.saved.length > 0 && (
        <Card title="Yadda saxlanmış ssenarilər" pad={false}>
          <Table>
            <thead><tr><th>Ad</th><th>İnvestisiya</th><th>Real əlavə qazanc</th><th>Özünüödəmə</th><th>Tarix</th><th /></tr></thead>
            <tbody>{data.saved.map((s: any) => (
              <tr key={s.id} className="cursor-pointer hover:bg-brand-50/40" onClick={() => setInp({ ...s.inputs, name: s.name })}>
                <td className="font-medium">{s.name}</td><td>{fmtAZN(s.inputs.investment)}</td><td>{fmtAZN(s.result.scenarios[1].extra_profit)}</td><td>{s.result.scenarios[1].payback_months ? `${s.result.scenarios[1].payback_months} ay` : '—'}</td><td>{fmtDate(s.created_at)}</td>
                <td><button onClick={(e) => { e.stopPropagation(); del(s.id); }} className="p-1.5 text-ink-muted hover:text-red-600" aria-label="Sil"><Trash2 className="h-4 w-4" /></button></td>
              </tr>
            ))}</tbody>
          </Table>
        </Card>
      )}
    </div>
  );
}
