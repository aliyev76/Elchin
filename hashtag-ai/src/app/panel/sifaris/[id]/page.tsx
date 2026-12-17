'use client';
import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft, Sparkles, Check, X, MapPin, CalendarDays, Wallet, FileSignature, ShieldCheck, Truck, ClipboardCheck, Star, PlayCircle,
  RefreshCw, Gavel, ChevronDown, CreditCard, Info, Layers,
} from 'lucide-react';
import { api, useApi } from '@/components/api';
import { Badge, Button, Callout, Card, ErrorBox, Field, Input, Modal, Progress, Spinner, Stars, StatusBadge, Table, Textarea, useToast, cx } from '@/components/ui';
import { ALLOC_STATUS, CONTRACT_STATUS, ORDER_STATUS, PAYMENT_STATUS, fmtAZN, fmtDate, sectorName, COMMISSION_RATE } from '@/lib/constants';

const FLOW = [
  ['open', 'Dərc olunub'], ['allocated', 'İcraçılar'], ['contracting', 'Müqavilə'], ['awaiting_payment', 'Ödəniş'], ['in_progress', 'İcra'], ['delivered', 'Keyfiyyət'], ['completed', 'Tamamlandı'],
];
const QC_ITEMS: Record<string, string> = { miqdar: 'Miqdar müqaviləyə uyğundur', qablasdirma: 'Qablaşdırma bütöv və vahiddir', keyfiyyet: 'Dad / görünüş nümunəyə uyğundur', etiket: 'Etiket və istehsal tarixi var', vaxtinda: 'Vaxtında təhvil verilib' };
const RISK: Record<string, { l: string; tone: any }> = { low: { l: 'Aşağı risk', tone: 'green' }, medium: { l: 'Orta risk', tone: 'amber' }, high: { l: 'Yüksək risk', tone: 'red' } };

function DemoBar({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50/70 p-3 flex flex-wrap items-center gap-3 text-sm">
      <PlayCircle className="h-4 w-4 text-amber-600" /><span className="text-amber-900 flex-1 min-w-[200px]"><b>Nümayiş rejimi:</b> qarşı tərəflərin hərəkətini simulyasiya edin (real istifadədə icraçılar öz kabinetlərindən edir).</span>
      {children}
    </div>
  );
}

export default function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const toast = useToast();
  const { data, loading, error, reload } = useApi<any>(`/orders/${id}`);
  const [plan, setPlan] = useState<any>(null);
  const [planning, setPlanning] = useState(false);
  const [maxEx, setMaxEx] = useState(5);
  const [share, setShare] = useState(40);
  const [busy, setBusy] = useState<string | null>(null);
  const [otp, setOtp] = useState<{ open: boolean; demo?: string; code: string }>({ open: false, code: '' });
  const [payOpen, setPayOpen] = useState(false);
  const [card, setCard] = useState('4169 7388 0000 1234');
  const [qc, setQc] = useState<any>(null);
  const [review, setReview] = useState<any>(null);
  const [dispute, setDispute] = useState<string | null>(null);
  const [showRejected, setShowRejected] = useState(false);

  useEffect(() => {
    if (data?.role === 'executor') {
      const mine = data.allocations[0];
      if (mine) router.replace(`/panel/icra/${mine.id}`);
    }
    if (data?.order) setMaxEx(data.order.max_executors ?? 5);
  }, [data, router]);

  if (loading) return <Spinner />;
  if (error || !data) return <ErrorBox error={error ?? 'Tapılmadı'} />;
  const { order: o, items, allocations, bids, payments, reviews } = data;
  const owner = data.role === 'owner';
  const active = allocations.filter((a: any) => !['declined', 'cancelled'].includes(a.status));
  const declined = allocations.filter((a: any) => a.status === 'declined');
  const flowIdx = Math.max(0, FLOW.findIndex(([k]) => k === o.status));
  const total = active.reduce((s: number, a: any) => s + Number(a.amount), 0);

  const run = async (key: string, fn: () => Promise<any>, msg: string) => {
    setBusy(key);
    try { const r = await fn(); toast(msg); await reload(); return r; } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(null); }
  };
  const doPlan = async () => {
    setPlanning(true);
    try { setPlan(await api(`/orders/${id}/plan`, { body: { max_executors: maxEx, max_share_pct: share } })); } catch (e: any) { toast(e.message, 'error'); } finally { setPlanning(false); }
  };
  const approvePlan = () => run('approve', () => api(`/orders/${id}/allocate`, { body: { max_executors: maxEx, max_share_pct: share } }).then((r) => { setPlan(null); return r; }), 'Plan təsdiqləndi — icraçılara dəvət göndərildi');
  const action = (a: string, extra: any = {}, msg = 'Yeniləndi') => run(a, () => api(`/orders/${id}/action`, { body: { action: a, ...extra } }), msg);
  const requestOtp = async () => {
    setBusy('otp');
    try { const r = await api(`/orders/${id}/action`, { body: { action: 'sign_all_otp' } }); setOtp({ open: true, demo: r.demo_code, code: '' }); } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(null); }
  };
  const signAll = async () => { await action('sign_all', { code: otp.code }, 'Bütün müqavilələr imzalandı'); setOtp({ open: false, code: '' }); };
  const pay = async () => { await action('pay', {}, 'Vəsait təhlükəsiz hesaba yatırıldı — icra başladı'); setPayOpen(false); };
  const submitQc = async () => {
    const r = await run('qc', () => api(`/allocations/${qc.alloc.id}`, { body: { action: 'qc', checklist: qc.checklist, sample_size: qc.sample_size, defects: qc.defects, note: qc.note } }), 'Keyfiyyət yoxlaması qeydə alındı');
    if (r) { toast(r.result === 'pass' ? 'Uğurlu — ödəniş icraçıya köçürüldü' : 'Uğursuz — icraçıdan düzəliş tələb olundu', r.result === 'pass' ? 'success' : 'error'); setQc(null); }
  };
  const submitReview = async () => {
    const r = await run('review', () => api('/reviews', { body: { order_id: o.id, to_user: review.to, scores: review.scores, comment: review.comment } }), 'Rəyiniz qeydə alındı');
    if (r) { toast(r.published ? 'Hər iki tərəf yazdı — rəylər dərc olundu' : 'Rəy qarşı tərəf yazdıqdan sonra dərc olunacaq', 'info'); setReview(null); }
  };
  const reviewedTo = new Set(reviews.filter((r: any) => r.from_user !== undefined && r.direction === 'customer_to_executor').map((r: any) => r.to_user));
  const executors = Array.from(new Map(active.filter((a: any) => a.status === 'completed').map((a: any) => [a.entrepreneur_id, a])).values()) as any[];

  return (
    <div className="space-y-6">
      <Link href={owner ? '/panel/sifarislerim' : '/panel/admin/sifarisler'} className="inline-flex items-center gap-1 text-sm text-ink-muted hover:text-brand"><ArrowLeft className="h-4 w-4" />Sifarişlər</Link>
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            {o.type === 'collective' ? <Badge tone="violet"><Layers className="h-3 w-3" />Kollektiv sifariş (AI)</Badge> : o.type === 'open' ? <Badge><Gavel className="h-3 w-3" />Açıq tender</Badge> : <Badge tone="gray">Birbaşa sifariş</Badge>}
            <StatusBadge map={ORDER_STATUS} value={o.status} />
          </div>
          <h1 className="text-2xl font-bold mt-2">{o.title}</h1>
          <p className="text-ink-muted mt-1 max-w-3xl">{o.description}</p>
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-soft mt-3">
            <span className="flex items-center gap-1.5"><CalendarDays className="h-4 w-4 text-brand" />Son tarix {fmtDate(o.deadline)}</span>
            <span className="flex items-center gap-1.5"><MapPin className="h-4 w-4 text-brand" />{o.region}</span>
            {o.budget && <span className="flex items-center gap-1.5"><Wallet className="h-4 w-4 text-brand" />Büdcə {fmtAZN(o.budget)}</span>}
            {!owner && <span>Sifarişçi: {o.customer_name}</span>}
          </div>
        </div>
        {owner && (
          <div className="flex gap-2 shrink-0">
            {['open', 'allocated', 'contracting', 'awaiting_payment'].includes(o.status) && <Button variant="danger" size="sm" onClick={() => confirm('Sifarişi ləğv etmək istəyirsiniz?') && run('cancel', () => api(`/orders/${id}`, { method: 'PATCH', body: { action: 'cancel' } }), 'Sifariş ləğv edildi')}>Ləğv et</Button>}
            {['in_progress', 'delivered'].includes(o.status) && <Button variant="danger" size="sm" onClick={() => setDispute('')}>Mübahisə aç</Button>}
          </div>
        )}
      </div>

      {!['cancelled', 'disputed'].includes(o.status) && (
        <div className="card p-4 overflow-x-auto">
          <div className="flex items-center min-w-[640px]">
            {FLOW.map(([k, l], i) => (
              <div key={k} className="flex-1 flex items-center last:flex-none">
                <div className="flex flex-col items-center gap-1">
                  <span className={cx('grid h-7 w-7 place-items-center rounded-full text-xs font-bold', i < flowIdx || o.status === 'completed' ? 'bg-brand text-white' : i === flowIdx ? 'bg-brand-100 text-brand ring-2 ring-brand' : 'bg-brand-50 text-ink-muted')}>{i < flowIdx || o.status === 'completed' ? <Check className="h-3.5 w-3.5" /> : i + 1}</span>
                  <span className="text-[11px] font-medium text-ink-soft whitespace-nowrap">{l}</span>
                </div>
                {i < FLOW.length - 1 && <div className={cx('h-0.5 flex-1 mx-1.5 mb-4', i < flowIdx ? 'bg-brand' : 'bg-brand-100')} />}
              </div>
            ))}
          </div>
        </div>
      )}
      {o.status === 'disputed' && <Callout tone="red" title="Mübahisə açılıb">Təhlükəsiz hesabdakı vəsait donduruldu. Administrator qərar verəcək.</Callout>}

      <Card title="Sifariş tərkibi" pad={false}>
        <Table>
          <thead><tr><th>Maddə</th><th>Kateqoriya</th><th>Həcm</th><th>Hədəf qiymət</th><th>Bölüşdürülüb</th></tr></thead>
          <tbody>
            {items.map((it: any) => {
              const done = active.filter((a: any) => a.order_item_id === it.id).reduce((s: number, a: any) => s + a.qty, 0);
              return (
                <tr key={it.id}><td className="font-medium">{it.name}</td><td>{sectorName(it.category)}</td><td>{it.qty} {it.unit}</td><td>{it.target_price ? fmtAZN(it.target_price, 2) : '—'}</td>
                  <td className="min-w-[160px]"><Progress value={(done / it.qty) * 100} tone={done >= it.qty ? 'green' : 'blue'} /><span className="text-xs text-ink-muted">{done} / {it.qty}</span></td></tr>
              );
            })}
          </tbody>
        </Table>
        {o.quality_requirements && <p className="px-5 py-3 text-sm border-t border-line"><b>Keyfiyyət tələbləri:</b> {o.quality_requirements}</p>}
      </Card>

      {/* ---------- AI KOLLEKTİV BÖLGÜ ---------- */}
      {owner && o.status === 'open' && active.length === 0 && (
        <div className="card overflow-hidden border-brand/30">
          <div className="bg-gradient-to-r from-brand to-brand-700 text-white p-5 sm:p-6 flex flex-col md:flex-row md:items-end gap-5 justify-between">
            <div>
              <p className="flex items-center gap-2 font-semibold"><Sparkles className="h-5 w-5" />AI Collective Order</p>
              <p className="text-white/85 text-sm mt-1 max-w-xl">Süni intellekt sahibkarların son tarixə qədər boş istehsal gücünü, qiymətini, reytinqini, vaxtında icra göstəricisini və məsafəsini təhlil edib sifarişi optimal bölüşdürür.</p>
            </div>
            <div className="flex flex-wrap items-end gap-4">
              <label className="text-sm"><span className="block text-white/80 mb-1">Maks. icraçı: <b>{maxEx}</b></span><input type="range" min={1} max={10} value={maxEx} onChange={(e) => setMaxEx(Number(e.target.value))} className="accent-white w-32" /></label>
              <label className="text-sm"><span className="block text-white/80 mb-1">Bir icraçıya maks. pay: <b>{share}%</b></span><input type="range" min={20} max={100} step={5} value={share} onChange={(e) => setShare(Number(e.target.value))} className="accent-white w-32" /></label>
              <Button variant="secondary" onClick={doPlan} loading={planning} icon={<Sparkles className="h-4 w-4" />}>{plan ? 'Yenidən hesabla' : 'AI ilə bölüşdür'}</Button>
            </div>
          </div>
          {plan && (
            <div className="p-5 sm:p-6 space-y-5">
              <Callout tone={plan.items.some((i: any) => i.shortage > 0) ? 'amber' : 'green'} title={plan.summary}>
                Son tarixə qədər {plan.workdays} iş günü · Ümumi dəyər <b>{fmtAZN(plan.total, 2)}</b> · Təxmini logistika {fmtAZN(plan.logistics)} · Çəkilər: qiymət 30%, reytinq 25%, vaxtında icra 20%, məsafə 15%, boş güc 10%.
              </Callout>
              {plan.items.map((ip: any) => (
                <div key={ip.item.id}>
                  <div className="flex items-center justify-between mb-2"><p className="font-semibold">{ip.item.name} — {ip.allocated}/{ip.requested} {ip.item.unit}</p><span className="text-sm text-ink-muted">{ip.candidates} namizəd təhlil edildi</span></div>
                  <Table className="rounded-xl border border-line">
                    <thead><tr><th>İcraçı</th><th>Pay</th><th className="text-right">Qiymət</th><th className="text-right">Məbləğ</th><th>Boş güc</th><th>Reytinq</th><th>Məsafə</th><th>AI balı</th><th>Risk</th></tr></thead>
                    <tbody>
                      {ip.rows.map((r: any) => (
                        <tr key={r.entrepreneur_id}>
                          <td><p className="font-medium">{r.name}</p><p className="text-xs text-ink-muted">{r.region}</p></td>
                          <td className="min-w-[150px]"><div className="flex items-center gap-2"><div className="flex-1 h-2 rounded-full bg-brand-50"><div className="h-full rounded-full bg-brand" style={{ width: `${(r.qty / ip.requested) * 100}%` }} /></div><b className="tabular-nums">{r.qty}</b></div></td>
                          <td className="text-right whitespace-nowrap">{fmtAZN(r.unit_price, 2)}</td>
                          <td className="text-right font-semibold whitespace-nowrap">{fmtAZN(r.amount)}</td>
                          <td className="whitespace-nowrap">{r.available} <span className="text-xs text-ink-muted">({Math.round(r.utilization * 100)}% yük)</span></td>
                          <td className="whitespace-nowrap">★ {r.rating.toFixed(1)} <span className="text-xs text-ink-muted">· {Math.round(r.on_time_rate * 100)}%</span></td>
                          <td className="whitespace-nowrap">{r.distance_km} km</td>
                          <td><span className="font-semibold">{r.score.toFixed(2)}</span></td>
                          <td><Badge tone={RISK[r.risk].tone}>{RISK[r.risk].l}</Badge></td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                  <div className="mt-2 grid md:grid-cols-2 gap-2">
                    {ip.rows.map((r: any) => <p key={r.entrepreneur_id} className="text-xs text-ink-muted"><b className="text-ink-soft">{r.name.split(' ')[0]}:</b> {r.reasons.join(' · ')}</p>)}
                  </div>
                  {ip.rejected.length > 0 && (
                    <button onClick={() => setShowRejected(!showRejected)} className="mt-2 text-sm text-ink-muted flex items-center gap-1 hover:text-brand"><ChevronDown className={cx('h-4 w-4 transition', showRejected && 'rotate-180')} />Seçilməyən namizədlər ({ip.rejected.length})</button>
                  )}
                  {showRejected && <ul className="mt-1 text-xs text-ink-muted space-y-0.5 pl-5 list-disc">{ip.rejected.map((r: any, i: number) => <li key={i}>{r.name} — {r.reason}</li>)}</ul>}
                </div>
              ))}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-line">
                <p className="text-sm text-ink-muted">Təsdiqlədikdə icraçılara platforma, SMS və WhatsApp vasitəsilə dəvət göndəriləcək.</p>
                <Button onClick={approvePlan} loading={busy === 'approve'} disabled={plan.items.every((i: any) => !i.rows.length)} icon={<Check className="h-4 w-4" />}>Planı təsdiqlə və dəvət göndər</Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ---------- AÇIQ TENDER TƏKLİFLƏRİ ---------- */}
      {owner && bids.length > 0 && ['open', 'allocated'].includes(o.status) && (
        <Card title="Daxil olan təkliflər" subtitle="Təklifi qəbul etdikdə icraçı birbaşa təyin olunur" pad={false}>
          <Table>
            <thead><tr><th>İcraçı</th><th>Maddə</th><th>Miqdar</th><th className="text-right">Vahid qiymət</th><th className="text-right">Cəmi</th><th>Müddət</th><th>Status</th><th /></tr></thead>
            <tbody>
              {bids.map((b: any) => (
                <tr key={b.id}>
                  <td><p className="font-medium">{b.full_name}</p><p className="text-xs text-ink-muted">{b.region} · ★ {Number(b.rating_avg).toFixed(1)}</p></td>
                  <td>{b.item_name}</td><td>{b.qty} {b.unit}</td><td className="text-right">{fmtAZN(b.unit_price, 2)}</td><td className="text-right font-semibold">{fmtAZN(b.qty * b.unit_price)}</td><td>{b.lead_days} gün</td>
                  <td><Badge tone={b.status === 'accepted' ? 'green' : b.status === 'rejected' ? 'red' : 'amber'}>{{ pending: 'Gözləyir', accepted: 'Qəbul edildi', rejected: 'Rədd edildi', withdrawn: 'Geri çəkildi' }[b.status as string]}</Badge></td>
                  <td className="whitespace-nowrap">{b.status === 'pending' && <><Button size="sm" onClick={() => run('bid' + b.id, () => api(`/bids/${b.id}/accept`, { body: {} }), 'Təklif qəbul edildi')} loading={busy === 'bid' + b.id}>Qəbul et</Button> <button className="p-1.5 text-ink-muted hover:text-red-600" onClick={() => run('rb' + b.id, () => api(`/bids/${b.id}/reject`, { body: {} }), 'Rədd edildi')} aria-label="Rədd et"><X className="h-4 w-4" /></button></>}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}

      {/* ---------- İCRAÇILAR ---------- */}
      {allocations.length > 0 && (
        <Card title="İcraçılar" subtitle={`${active.length} aktiv icraçı · ümumi ${fmtAZN(total, 2)}`} pad={false}
          action={owner && o.status === 'allocated' && allocations.some((a: any) => a.status === 'invited') ? <Button size="sm" variant="soft" icon={<RefreshCw className="h-4 w-4" />} onClick={() => reload()}>Yenilə</Button> : undefined}>
          <Table>
            <thead><tr><th>İcraçı</th><th>Maddə</th><th>Pay</th><th className="text-right">Məbləğ</th><th>Status</th><th>İrəliləyiş</th><th>Müqavilə</th><th>Ödəniş</th><th /></tr></thead>
            <tbody>
              {allocations.map((a: any) => (
                <tr key={a.id} className={['declined', 'cancelled'].includes(a.status) ? 'opacity-60' : ''}>
                  <td><p className="font-medium">{a.full_name}</p><p className="text-xs text-ink-muted">{a.region}{a.risk ? ` · ${RISK[a.risk]?.l.toLowerCase()}` : ''}</p></td>
                  <td>{a.item_name}</td>
                  <td className="whitespace-nowrap">{a.qty} {a.unit}</td>
                  <td className="text-right font-semibold whitespace-nowrap">{fmtAZN(a.amount)}</td>
                  <td><StatusBadge map={ALLOC_STATUS} value={a.status} /></td>
                  <td className="min-w-[110px]">{['in_progress', 'rework', 'delivered', 'completed'].includes(a.status) ? <><Progress value={a.progress} tone={a.status === 'completed' ? 'green' : 'blue'} /><span className="text-xs text-ink-muted">{a.progress}%</span></> : '—'}</td>
                  <td>{a.contract_status ? <Link href={`/panel/muqavileler/${a.contract_id}`}><StatusBadge map={CONTRACT_STATUS} value={a.contract_status} /></Link> : '—'}</td>
                  <td>{a.payment_status ? <StatusBadge map={PAYMENT_STATUS} value={a.payment_status} /> : '—'}</td>
                  <td className="whitespace-nowrap">
                    {owner && a.status === 'delivered' && <Button size="sm" icon={<ClipboardCheck className="h-4 w-4" />} onClick={() => setQc({ alloc: a, checklist: Object.fromEntries(Object.keys(QC_ITEMS).map((k) => [k, true])), sample_size: Math.min(20, a.qty), defects: 0, note: '' })}>Yoxla</Button>}
                    {owner && a.status === 'declined' && <Button size="sm" variant="soft" icon={<Sparkles className="h-4 w-4" />} loading={busy === 'alt' + a.id} onClick={() => run('alt' + a.id, () => api(`/allocations/${a.id}`, { body: { action: 'alternative' } }), 'AI alternativ icraçı tapdı və dəvət göndərdi')}>Alternativ tap</Button>}
                    {a.last_qc && <span className="ml-1 text-xs text-ink-muted" title={a.last_qc.note ?? ''}>QC: {a.last_qc.result === 'pass' ? '✓' : '✗'}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          {owner && declined.length > 0 && o.status === 'allocated' && <div className="p-4 border-t border-line"><Callout tone="amber">{declined.length} icraçı imtina etdi. “Alternativ tap” ilə AI boş qalan həcmi digər sahibkarlara bölüşdürəcək.</Callout></div>}
        </Card>
      )}

      {/* ---------- MƏRHƏLƏYƏ UYĞUN ƏMƏLİYYATLAR ---------- */}
      {owner && o.status === 'allocated' && allocations.some((a: any) => a.status === 'invited') && (
        <DemoBar><Button size="sm" variant="secondary" loading={busy === 'simulate_accept'} onClick={() => action('simulate_accept', {}, 'İcraçılar dəvəti qəbul etdi — müqavilələr hazırlandı')}>İcraçıların qəbulunu simulyasiya et</Button></DemoBar>
      )}
      {owner && o.status === 'contracting' && (
        <Card title="Elektron müqavilələr" subtitle="Hər icraçı ilə ayrıca müqavilə avtomatik hazırlanıb" action={<FileSignature className="h-5 w-5 text-brand" />}>
          <div className="flex flex-wrap gap-3 items-center">
            {active.some((a: any) => a.contract_status === 'sent' || a.contract_status === 'signed_b') ? (
              <Button onClick={requestOtp} loading={busy === 'otp'} icon={<FileSignature className="h-4 w-4" />}>Bütün müqavilələri SMS kodu ilə imzala</Button>
            ) : <Badge tone="blue">Siz imzalamısınız — icraçıların imzası gözlənilir</Badge>}
            <Link href="/panel/muqavileler" className="text-sm link">Müqavilələrə bax</Link>
          </div>
          {active.some((a: any) => ['sent', 'signed_a'].includes(a.contract_status)) && <div className="mt-4"><DemoBar><Button size="sm" variant="secondary" loading={busy === 'simulate_sign'} onClick={() => action('simulate_sign', {}, 'İcraçılar müqavilələri imzaladı')}>İcraçıların imzasını simulyasiya et</Button></DemoBar></div>}
        </Card>
      )}
      {owner && o.status === 'awaiting_payment' && (
        <Card title="Təhlükəsiz ödəniş" action={<ShieldCheck className="h-5 w-5 text-brand" />}>
          <div className="grid md:grid-cols-[1fr_auto] gap-4 items-center">
            <div className="text-sm space-y-1">
              <p>Ümumi məbləğ: <b className="text-lg">{fmtAZN(total, 2)}</b></p>
              <p className="text-ink-muted">Vəsait tərəfdaş bankın təhlükəsiz hesabında saxlanılır və hər icraçıya yalnız keyfiyyət yoxlamasından sonra köçürülür. Platforma xidmət haqqı ({COMMISSION_RATE * 100}%) icraçılardan tutulur.</p>
            </div>
            <Button size="lg" onClick={() => setPayOpen(true)} icon={<CreditCard className="h-5 w-5" />}>Ödəniş et</Button>
          </div>
        </Card>
      )}
      {owner && o.status === 'in_progress' && active.some((a: any) => ['in_progress', 'rework'].includes(a.status)) && (
        <DemoBar><Button size="sm" variant="secondary" loading={busy === 'simulate_delivery'} onClick={() => action('simulate_delivery', {}, 'Bütün paylar təhvil verildi — keyfiyyət yoxlamasını aparın')} icon={<Truck className="h-4 w-4" />}>İcraçıların təhvilini simulyasiya et</Button></DemoBar>
      )}
      {owner && active.some((a: any) => a.status === 'delivered') && <Callout title="Keyfiyyət yoxlaması">Təhvil verilmiş paylar üçün “Yoxla” düyməsini basın. Uğurlu yoxlamadan sonra ödəniş avtomatik icraçıya köçürülür.</Callout>}

      {owner && o.status === 'completed' && (
        <Card title="İcraçıları qiymətləndirin" subtitle="Rəylər hər iki tərəf yazdıqdan sonra (və ya 14 gün sonra) eyni anda dərc olunur" action={<Star className="h-5 w-5 text-amber-400" />}>
          <div className="grid md:grid-cols-2 gap-3">
            {executors.map((a: any) => (
              <div key={a.entrepreneur_id} className="flex items-center gap-3 rounded-xl border border-line p-3">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-50 text-brand font-bold">{a.full_name[0]}</span>
                <span className="flex-1 font-medium text-sm">{a.full_name}</span>
                {reviewedTo.has(a.entrepreneur_id) ? <Badge tone="green"><Check className="h-3 w-3" />Rəy yazılıb</Badge> : <Button size="sm" onClick={() => setReview({ to: a.entrepreneur_id, name: a.full_name, scores: { keyfiyyet: 5, vaxt: 5, unsiyyet: 5, deyer: 5 }, comment: '' })}>Qiymətləndir</Button>}
              </div>
            ))}
          </div>
        </Card>
      )}

      {payments.length > 0 && (
        <Card title="Ödənişlər" pad={false}>
          <Table>
            <thead><tr><th>Alan</th><th className="text-right">Məbləğ</th><th className="text-right">Komissiya</th><th>Status</th><th>İstinad</th><th>Tarix</th></tr></thead>
            <tbody>{payments.map((p: any) => <tr key={p.id}><td>{p.payee_name}</td><td className="text-right font-semibold">{fmtAZN(p.amount, 2)}</td><td className="text-right">{fmtAZN(p.commission, 2)}</td><td><StatusBadge map={PAYMENT_STATUS} value={p.status} /></td><td className="text-xs text-ink-muted">{p.provider_ref}</td><td>{fmtDate(p.created_at)}</td></tr>)}</tbody>
          </Table>
        </Card>
      )}

      {/* ---------- MODALLAR ---------- */}
      <Modal open={otp.open} onClose={() => setOtp({ open: false, code: '' })} title="Elektron imza" footer={<><Button variant="ghost" onClick={() => setOtp({ open: false, code: '' })}>Ləğv et</Button><Button onClick={signAll} loading={busy === 'sign_all'} disabled={otp.code.length !== 6}>İmzala</Button></>}>
        <p className="text-sm">Telefonunuza 6 rəqəmli kod göndərildi. Kodu daxil etməklə bu sifariş üzrə bütün müqavilələri imzalayırsınız.</p>
        <Field label="SMS kodu" className="mt-4"><Input value={otp.code} onChange={(e) => setOtp({ ...otp, code: e.target.value.replace(/\D/g, '').slice(0, 6) })} inputMode="numeric" autoFocus placeholder="••••••" className="text-center text-xl tracking-[0.5em]" /></Field>
        {otp.demo && <p className="hint mt-2">Demo SMS rejimi: kod <b className="text-brand">{otp.demo}</b> <button className="link ml-1" onClick={() => setOtp({ ...otp, code: otp.demo! })}>daxil et</button></p>}
      </Modal>

      <Modal open={payOpen} onClose={() => setPayOpen(false)} title="Təhlükəsiz ödəniş" footer={<><Button variant="ghost" onClick={() => setPayOpen(false)}>Ləğv et</Button><Button onClick={pay} loading={busy === 'pay'} icon={<ShieldCheck className="h-4 w-4" />}>{fmtAZN(total, 2)} ödə</Button></>}>
        <Callout tone="amber" icon={<Info className="h-5 w-5 shrink-0" />}>Demo ödəniş şlüzü: real kartdan pul çıxılmır. Real rejimdə istifadəçi bankın 3-D Secure səhifəsinə yönləndirilir və kart məlumatları platformada saxlanılmır.</Callout>
        <div className="grid gap-3 mt-4">
          <Field label="Kart nömrəsi"><Input value={card} onChange={(e) => setCard(e.target.value)} inputMode="numeric" /></Field>
          <div className="grid grid-cols-2 gap-3"><Field label="Bitmə tarixi"><Input defaultValue="12/28" /></Field><Field label="CVV"><Input defaultValue="123" type="password" /></Field></div>
          <div className="rounded-xl bg-brand-50 p-3 text-sm">{active.length} icraçı üçün təhlükəsiz hesaba: <b>{fmtAZN(total, 2)}</b></div>
        </div>
      </Modal>

      <Modal open={!!qc} onClose={() => setQc(null)} title={`Keyfiyyət yoxlaması — ${qc?.alloc?.full_name ?? ''}`} footer={<><Button variant="ghost" onClick={() => setQc(null)}>Ləğv et</Button><Button onClick={submitQc} loading={busy === 'qc'}>Nəticəni qeyd et</Button></>}>
        {qc && (
          <div className="grid gap-4">
            <p className="text-sm text-ink-muted">{qc.alloc.qty} {qc.alloc.unit} “{qc.alloc.item_name}”. Miqdar və keyfiyyət kritik meyarlardır; qüsur dərəcəsi 5%-dən çox olmamalıdır.</p>
            <div className="space-y-2">
              {Object.entries(QC_ITEMS).map(([k, l]) => (
                <label key={k} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5 cursor-pointer text-sm">
                  <input type="checkbox" checked={qc.checklist[k]} onChange={(e) => setQc({ ...qc, checklist: { ...qc.checklist, [k]: e.target.checked } })} className="h-4 w-4 accent-brand" />
                  <span className="flex-1">{l}</span>{['miqdar', 'keyfiyyet'].includes(k) && <Badge tone="gray">kritik</Badge>}
                </label>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Yoxlanılan nümunə"><Input type="number" min={1} value={qc.sample_size} onChange={(e) => setQc({ ...qc, sample_size: Number(e.target.value) })} /></Field>
              <Field label="Qüsurlu nümunə"><Input type="number" min={0} value={qc.defects} onChange={(e) => setQc({ ...qc, defects: Number(e.target.value) })} /></Field>
            </div>
            <div className={cx('rounded-xl p-3 text-sm', qc.defects / Math.max(1, qc.sample_size) <= 0.05 && qc.checklist.miqdar && qc.checklist.keyfiyyet ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-800')}>
              Qüsur dərəcəsi: <b>{((qc.defects / Math.max(1, qc.sample_size)) * 100).toFixed(1)}%</b> → {qc.defects / Math.max(1, qc.sample_size) <= 0.05 && qc.checklist.miqdar && qc.checklist.keyfiyyet ? 'Qəbul ediləcək, ödəniş köçürüləcək' : 'Rədd ediləcək, düzəliş tələb olunacaq'}
            </div>
            <Field label="Qeyd"><Textarea value={qc.note} onChange={(e) => setQc({ ...qc, note: e.target.value })} className="min-h-[60px]" /></Field>
          </div>
        )}
      </Modal>

      <Modal open={!!review} onClose={() => setReview(null)} title={`Rəy: ${review?.name ?? ''}`} footer={<><Button variant="ghost" onClick={() => setReview(null)}>Ləğv et</Button><Button onClick={submitReview} loading={busy === 'review'}>Göndər</Button></>}>
        {review && (
          <div className="grid gap-4">
            {Object.entries({ keyfiyyet: 'Keyfiyyət', vaxt: 'Vaxtında icra', unsiyyet: 'Ünsiyyət', deyer: 'Qiymətin dəyərə uyğunluğu' }).map(([k, l]) => (
              <div key={k} className="flex items-center justify-between"><span className="text-sm font-medium">{l}</span><Stars value={review.scores[k]} onChange={(v) => setReview({ ...review, scores: { ...review.scores, [k]: v } })} size={24} /></div>
            ))}
            <Field label="Rəy"><Textarea value={review.comment} onChange={(e) => setReview({ ...review, comment: e.target.value })} placeholder="Təcrübənizi bölüşün" /></Field>
          </div>
        )}
      </Modal>

      <Modal open={dispute !== null} onClose={() => setDispute(null)} title="Mübahisə aç" footer={<><Button variant="ghost" onClick={() => setDispute(null)}>Geri</Button><Button variant="danger" onClick={async () => { await action('dispute', { reason: dispute }, 'Mübahisə açıldı — vəsait donduruldu'); setDispute(null); }}>Göndər</Button></>}>
        <Callout tone="amber">Mübahisə açıldıqda təhlükəsiz hesabdakı vəsait dondurulur və administrator qərar verir.</Callout>
        <Field label="Səbəb" className="mt-4"><Textarea value={dispute ?? ''} onChange={(e) => setDispute(e.target.value)} /></Field>
      </Modal>
    </div>
  );
}
