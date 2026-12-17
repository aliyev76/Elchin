'use client';
import Link from 'next/link';
import { Wallet, TrendingUp, TrendingDown, Target, Bot, Sparkles, AlertTriangle, ArrowRight, Radar, ClipboardList, Mic, Calculator, Handshake } from 'lucide-react';
import { useApi } from '../api';
import { Badge, Button, Callout, Card, Empty, Progress, Spinner, Stat, StatusBadge } from '../ui';
import { IncomeExpenseChart } from '../charts';
import { ALLOC_STATUS, fmtAZN, fmtDate } from '@/lib/constants';

export default function EntrepreneurHome({ name, verification }: { name: string; verification: string }) {
  const { data: fin } = useApi<any>('/finance/summary');
  const { data: fc } = useApi<any>('/forecast');
  const { data: inv } = useApi<any>('/inventory');
  const { data: b2b } = useApi<any>('/b2b');
  const { data: ex } = useApi<any>('/orders?scope=executing');
  const { data: rad } = useApi<any>('/radar');
  const first = name.split(' ')[0];
  const low = (inv?.items ?? []).filter((i: any) => i.low);
  const prev = fin?.series?.length >= 2 ? fin.series[fin.series.length - 2] : null;
  const activeAlloc = (ex?.items ?? []).filter((a: any) => !['completed', 'declined', 'cancelled'].includes(a.status));
  const tip = b2b?.suppliers?.[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Salam, {first}! 👋</h1>
          <p className="text-ink-muted mt-1">Biznesinizin bu günkü vəziyyəti.</p>
        </div>
        <div className="flex gap-2">
          <Button href="/panel/ai" icon={<Mic className="h-4 w-4" />}>Satış / xərc de</Button>
          <Button href="/panel/maliyye" variant="secondary">Əməliyyat əlavə et</Button>
        </div>
      </div>

      {verification !== 'verified' && (
        <Callout tone="amber" title={verification === 'pending' ? 'Profiliniz yoxlanılır' : 'Profiliniz təsdiqlənməyib'}>
          Uçot və AI köməkçi açıqdır. Tenderlərdə iştirak və ödəniş qəbulu üçün <Link href="/panel/profil" className="link">VÖEN və sənədlərinizi</Link> əlavə edin.
        </Callout>
      )}

      {!fin ? <Spinner /> : (
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
          <Stat label="Bu ay satış" value={fmtAZN(fin.income)} icon={<TrendingUp className="h-5 w-5" />} hint={`${fin.sales_count} satış`} />
          <Stat label="Bu ay xərc" value={fmtAZN(fin.expense)} icon={<TrendingDown className="h-5 w-5" />} tone="amber" hint={fin.by_category[0] ? `Ən çox: ${fin.by_category[0].category}` : undefined} />
          <Stat label="Xalis qazanc" value={fmtAZN(fin.profit)} icon={<Wallet className="h-5 w-5" />} tone={fin.profit >= 0 ? 'green' : 'red'} hint={prev ? `Keçən ay: ${fmtAZN(prev.profit)}` : undefined} />
          <div className="card p-5">
            <div className="flex items-center justify-between"><span className="text-sm text-ink-muted">Aylıq hədəf</span><span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-50 text-brand"><Target className="h-5 w-5" /></span></div>
            <div className="mt-2 text-[26px] font-bold tabular-nums">{fin.target_pct ?? 0}%</div>
            <Progress value={fin.target_pct ?? 0} tone={(fin.target_pct ?? 0) >= 100 ? 'green' : 'blue'} />
            <p className="text-xs text-ink-muted mt-2">Hədəf: {fmtAZN(fin.target)}</p>
          </div>
        </div>
      )}

      <div className="grid xl:grid-cols-[1.6fr_1fr] gap-6">
        <Card title="Gəlir və xərc" subtitle="Son 6 ay" action={<Link href="/panel/maliyye" className="text-sm link">Ətraflı</Link>}>
          {fin ? <IncomeExpenseChart data={fin.series} /> : <Spinner />}
        </Card>
        <div className="card p-5 bg-gradient-to-br from-brand to-brand-800 text-white border-0">
          <div className="flex items-center gap-2 font-semibold"><span className="grid h-8 w-8 place-items-center rounded-lg bg-white/15"><Sparkles className="h-4 w-4" /></span>Günün AI tövsiyəsi</div>
          {tip ? (
            <>
              <p className="mt-4 leading-relaxed text-white/90">{tip.message}</p>
              <div className="mt-4 rounded-xl bg-white/10 p-3 text-sm">Aylıq qənaət: <b className="text-lg">{fmtAZN(tip.saving)}</b> · məsafə {tip.dist} km</div>
              <Button href="/panel/terefdasliq" variant="secondary" className="mt-4 w-full !border-white/40">Əlaqə yarat</Button>
            </>
          ) : fc ? (
            <p className="mt-4 leading-relaxed text-white/90">{fc.months[0].note}. Gələn ay üçün satış proqnozu: <b>{fmtAZN(fc.months[0].income)}</b>.</p>
          ) : <Spinner />}
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <Card title="Aktiv sifarişlər" action={<Link href="/panel/sifarislerim" className="text-sm link">Hamısı</Link>} pad={false}>
          {!ex ? <Spinner /> : activeAlloc.length === 0 ? <Empty icon={<ClipboardList />} title="Aktiv sifariş yoxdur" action={<Button size="sm" href="/panel/tenderler">Tenderlərə bax</Button>} /> : (
            <div className="divide-y divide-line">
              {activeAlloc.slice(0, 5).map((a: any) => (
                <Link key={a.id} href={`/panel/icra/${a.id}`} className="block px-5 py-3.5 hover:bg-brand-50/50">
                  <div className="flex justify-between gap-2"><p className="font-medium text-sm line-clamp-1">{a.title}</p><StatusBadge map={ALLOC_STATUS} value={a.status} /></div>
                  <p className="text-xs text-ink-muted mt-1">{a.qty} {a.unit} · {fmtAZN(a.amount)} · son tarix {fmtDate(a.due_date)}</p>
                  {['in_progress', 'rework'].includes(a.status) && <div className="mt-2"><Progress value={a.progress} /></div>}
                </Link>
              ))}
            </div>
          )}
        </Card>

        <Card title="Satış proqnozu" subtitle={fc ? `Etibarlılıq: ${fc.confidence}` : undefined}>
          {!fc ? <Spinner /> : (
            <div className="space-y-3">
              {fc.months.map((m: any) => (
                <div key={m.month}>
                  <div className="flex justify-between text-sm"><span className="font-medium">{m.month}</span><span className="font-semibold tabular-nums">{fmtAZN(m.income)}</span></div>
                  <div className="h-2 rounded-full bg-brand-50 mt-1.5"><div className="h-full rounded-full bg-brand" style={{ width: `${Math.min(100, (m.income / Math.max(...fc.months.map((x: any) => x.income), 1)) * 100)}%` }} /></div>
                  <p className="text-xs text-ink-muted mt-1">{m.note}</p>
                </div>
              ))}
              <p className="text-xs text-ink-muted pt-1 border-t border-line">{fc.basis}</p>
            </div>
          )}
        </Card>

        <Card title="Anbar xəbərdarlığı" action={<Link href="/panel/kataloq" className="text-sm link">Anbar</Link>}>
          {!inv ? <Spinner /> : low.length === 0 ? <p className="text-sm text-ink-muted">Bütün ehtiyatlar normal səviyyədədir.</p> : (
            <div className="space-y-2.5">
              {low.map((i: any) => (
                <div key={i.id} className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5">
                  <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                  <div className="flex-1 text-sm"><b>{i.name}</b>: {Number(i.qty)} {i.unit} <span className="text-ink-muted">(min. {Number(i.min_qty)})</span></div>
                </div>
              ))}
              <Button href="/panel/terefdasliq" size="sm" variant="soft" icon={<Handshake className="h-4 w-4" />} className="w-full">Ucuz təchizatçı tap</Button>
            </div>
          )}
        </Card>
      </div>

      <div className="grid lg:grid-cols-[1.4fr_1fr] gap-6">
        <Card title="Fürsət radarı" subtitle="Sizin rayon və sahəniz üzrə" action={<Link href="/panel/radar" className="text-sm link">Hamısı</Link>} pad={false}>
          {!rad ? <Spinner /> : (
            <div className="divide-y divide-line">
              {rad.items.slice(0, 4).map((o: any) => (
                <div key={`${o.source_type}-${o.id}`} className="px-5 py-3.5 flex items-start gap-3">
                  <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-50 text-brand shrink-0"><Radar className="h-4 w-4" /></span>
                  <div className="flex-1 min-w-0"><p className="text-sm font-medium">{o.title}</p><p className="text-xs text-ink-muted mt-0.5">{o.kind} · {o.region} · {fmtDate(o.deadline)}</p></div>
                  <Badge tone={o.relevance >= 75 ? 'green' : 'blue'}>{o.relevance}%</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
        <Card title="Sürətli əməliyyatlar">
          <div className="grid grid-cols-2 gap-3">
            {[['/panel/ai', Bot, 'AI-dan soruş'], ['/panel/qiymet', Calculator, 'Qiymət hesabla'], ['/panel/tenderler', ClipboardList, 'Tenderlər'], ['/panel/ekiz', TrendingUp, 'Qərarı simulyasiya et']].map(([href, I, t]: any) => (
              <Link key={href} href={href} className="rounded-xl border border-line p-4 hover:border-brand/40 hover:bg-brand-50/50 transition">
                <I className="h-5 w-5 text-brand" />
                <p className="text-sm font-semibold mt-2 flex items-center justify-between">{t}<ArrowRight className="h-4 w-4 text-ink-muted" /></p>
              </Link>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
