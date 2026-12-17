'use client';
import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check, X, Truck, FileSignature, ShieldCheck, Sparkles, Phone, MapPin, CalendarDays, AlertTriangle, ClipboardCheck } from 'lucide-react';
import { api, useApi } from '@/components/api';
import { Button, Callout, Card, ErrorBox, Field, Modal, Spinner, StatusBadge, Textarea, useToast, cx } from '@/components/ui';
import { ALLOC_STATUS, CONTRACT_STATUS, PAYMENT_STATUS, fmtAZN, fmtDate } from '@/lib/constants';

const STEPS = [['invited', 'Dəvət'], ['accepted', 'Qəbul'], ['contract', 'Müqavilə'], ['in_progress', 'İcra'], ['delivered', 'Təhvil'], ['completed', 'Ödəniş']];

export default function AllocationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const toast = useToast();
  const { data, loading, error, reload } = useApi<any>(`/allocations/${id}`);
  const [progress, setProgress] = useState(0);
  const [decline, setDecline] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => { if (data) setProgress(data.allocation.progress); }, [data]);
  if (loading) return <Spinner />;
  if (error || !data) return <ErrorBox error={error ?? 'Tapılmadı'} />;
  const a = data.allocation;
  const act = async (action: string, extra: any = {}, msg = 'Yeniləndi') => {
    setBusy(action);
    try { await api(`/allocations/${id}`, { body: { action, ...extra } }); toast(msg); setDecline(false); reload(); } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(null); }
  };
  const stepIdx = a.status === 'invited' ? 0 : a.status === 'accepted' ? (data.contract?.status === 'signed' ? 3 : 2) : ['in_progress', 'rework'].includes(a.status) ? 3 : a.status === 'delivered' ? 4 : a.status === 'completed' ? 6 : 0;
  return (
    <div className="space-y-6 max-w-5xl">
      <Link href="/panel/sifarislerim" className="inline-flex items-center gap-1 text-sm text-ink-muted hover:text-brand"><ArrowLeft className="h-4 w-4" />Sifarişlərim</Link>
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div><h1 className="text-2xl font-bold">{a.title}</h1><p className="text-ink-muted mt-1">Sifarişçi: {a.customer_name} · reytinq {Number(a.customer_rating).toFixed(1)}</p></div>
        <StatusBadge map={ALLOC_STATUS} value={a.status} />
      </div>

      {!['declined', 'cancelled'].includes(a.status) && (
        <div className="card p-5">
          <div className="flex items-center">
            {STEPS.map(([k, l], i) => (
              <div key={k} className="flex-1 flex items-center last:flex-none">
                <div className="flex flex-col items-center gap-1.5">
                  <span className={cx('grid h-8 w-8 place-items-center rounded-full text-xs font-bold', i < stepIdx ? 'bg-brand text-white' : i === stepIdx ? 'bg-brand-100 text-brand ring-2 ring-brand' : 'bg-brand-50 text-ink-muted')}>{i < stepIdx ? <Check className="h-4 w-4" /> : i + 1}</span>
                  <span className="text-xs font-medium text-ink-soft whitespace-nowrap">{l}</span>
                </div>
                {i < STEPS.length - 1 && <div className={cx('h-0.5 flex-1 mx-2 mb-5', i < stepIdx ? 'bg-brand' : 'bg-brand-100')} />}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-[1.4fr_1fr] gap-6">
        <div className="space-y-6">
          <Card title="Sizin payınız">
            <div className="grid sm:grid-cols-3 gap-3">
              <div className="rounded-xl bg-brand-50 p-4"><p className="text-xs text-ink-muted">Həcm</p><p className="text-xl font-bold">{a.qty} {a.unit}</p><p className="text-xs text-ink-muted">{a.item_name}</p></div>
              <div className="rounded-xl bg-brand-50 p-4"><p className="text-xs text-ink-muted">Vahid qiyməti</p><p className="text-xl font-bold">{fmtAZN(a.unit_price, 2)}</p></div>
              <div className="rounded-xl bg-brand text-white p-4"><p className="text-xs text-white/80">Ümumi məbləğ</p><p className="text-xl font-bold">{fmtAZN(a.amount, 2)}</p><p className="text-xs text-white/80">komissiya 3%: {fmtAZN(a.amount * 0.03, 2)}</p></div>
            </div>
            <div className="grid sm:grid-cols-2 gap-x-6 gap-y-2 mt-5 text-sm">
              <p className="flex items-center gap-2"><CalendarDays className="h-4 w-4 text-brand" />Təhvil tarixi: <b>{fmtDate(a.due_date)}</b></p>
              <p className="flex items-center gap-2"><MapPin className="h-4 w-4 text-brand" />{a.delivery_address ?? a.region}{a.distance_km ? ` · ${a.distance_km} km` : ''}</p>
              {['accepted', 'in_progress', 'delivered', 'completed', 'rework'].includes(a.status) && <p className="flex items-center gap-2"><Phone className="h-4 w-4 text-brand" />{a.customer_phone}</p>}
              {a.risk && <p className="flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-brand" />Gecikmə riski: <b>{a.risk === 'low' ? 'aşağı' : a.risk === 'medium' ? 'orta' : 'yüksək'}</b></p>}
            </div>
            {a.quality_requirements && <Callout title="Keyfiyyət tələbləri">{a.quality_requirements}</Callout>}
            {a.reason && <div className="mt-4 rounded-xl border border-brand-200 p-3 text-sm flex gap-2"><Sparkles className="h-4 w-4 text-brand shrink-0 mt-0.5" /><span><b>AI niyə sizi seçdi:</b> {a.reason}</span></div>}
          </Card>

          {a.status === 'invited' && (
            <Card title="Dəvətə cavab verin">
              <p className="text-sm text-ink-muted mb-4">Qəbul etdikdə elektron müqavilə avtomatik hazırlanacaq. Gücünüz çatmırsa imtina edin — AI alternativ icraçı tapacaq.</p>
              <div className="flex gap-3">
                <Button onClick={() => act('accept', {}, 'Dəvət qəbul edildi')} loading={busy === 'accept'} icon={<Check className="h-4 w-4" />}>Qəbul edirəm</Button>
                <Button variant="danger" onClick={() => setDecline(true)} icon={<X className="h-4 w-4" />}>İmtina</Button>
              </div>
            </Card>
          )}
          {['in_progress', 'rework'].includes(a.status) && (
            <Card title="İcranın gedişi">
              {a.status === 'rework' && <Callout tone="red" title="Düzəliş tələb olunur">Son keyfiyyət yoxlamasından keçmədi. Düzəliş edib yenidən təhvil verin.</Callout>}
              <Field label={`Hazırlıq: ${progress}%`} className="mt-3"><input type="range" min={0} max={100} step={5} value={progress} onChange={(e) => setProgress(Number(e.target.value))} className="w-full accent-brand" /></Field>
              <div className="flex flex-wrap gap-3 mt-4">
                <Button variant="secondary" onClick={() => act('progress', { progress }, 'İrəliləyiş yeniləndi')} loading={busy === 'progress'}>Yadda saxla</Button>
                <Button onClick={() => act('deliver', {}, 'Təhvil verildi — sifarişçi yoxlama aparacaq')} loading={busy === 'deliver'} icon={<Truck className="h-4 w-4" />}>Təhvil verdim</Button>
              </div>
            </Card>
          )}
          {a.status === 'delivered' && <Callout title="Keyfiyyət yoxlaması gözlənilir">Sifarişçi nümunə üzrə yoxlama aparacaq. Uğurlu olduqda ödəniş avtomatik balansınıza köçürüləcək.</Callout>}
          {a.status === 'completed' && <Callout tone="green" title="Sifariş tamamlandı">Ödəniş köçürüldü və maliyyə uçotunuza gəlir kimi yazıldı. <Link href="/panel/reyler" className="link">Sifarişçini qiymətləndirin</Link>.</Callout>}
          {a.status === 'declined' && <Callout tone="red">Bu dəvətdən imtina etmisiniz.</Callout>}

          {data.quality_checks.length > 0 && (
            <Card title="Keyfiyyət yoxlamaları">
              {data.quality_checks.map((q: any) => (
                <div key={q.id} className="flex items-start gap-3 py-2.5 border-b border-line last:border-0 text-sm">
                  <ClipboardCheck className={cx('h-5 w-5', q.result === 'pass' ? 'text-emerald-600' : 'text-red-600')} />
                  <div className="flex-1"><b>{q.result === 'pass' ? 'Uğurlu' : 'Uğursuz'}</b> · {q.defects}/{q.sample_size} qüsurlu nümunə{q.note && <p className="text-ink-muted">{q.note}</p>}</div>
                  <span className="text-xs text-ink-muted">{fmtDate(q.created_at)}</span>
                </div>
              ))}
            </Card>
          )}
        </div>
        <div className="space-y-6">
          <Card title="Müqavilə" action={<FileSignature className="h-5 w-5 text-brand" />}>
            {data.contract ? (
              <div className="space-y-3">
                <div className="flex justify-between text-sm"><span>№ {data.contract.number}</span><StatusBadge map={CONTRACT_STATUS} value={data.contract.status} /></div>
                <Button href={`/panel/muqavileler/${data.contract.id}`} variant={data.contract.signed_b_at ? 'secondary' : 'primary'} className="w-full">{data.contract.signed_b_at ? 'Müqaviləyə bax' : 'Oxu və imzala'}</Button>
              </div>
            ) : <p className="text-sm text-ink-muted">Bütün icraçılar dəvəti qəbul etdikdən sonra müqavilə avtomatik hazırlanacaq.</p>}
          </Card>
          <Card title="Ödəniş" action={<ShieldCheck className="h-5 w-5 text-brand" />}>
            {data.payment ? (
              <div className="space-y-2 text-sm">
                <div className="flex justify-between"><span>Status</span><StatusBadge map={PAYMENT_STATUS} value={data.payment.status} /></div>
                <div className="flex justify-between"><span>Məbləğ</span><b>{fmtAZN(data.payment.amount, 2)}</b></div>
                <div className="flex justify-between"><span>Komissiya</span><span>−{fmtAZN(data.payment.commission, 2)}</span></div>
                <div className="flex justify-between border-t border-line pt-2"><span>Sizə çatacaq</span><b>{fmtAZN(data.payment.amount - data.payment.commission, 2)}</b></div>
                <p className="text-xs text-ink-muted">İstinad: {data.payment.provider_ref}</p>
              </div>
            ) : <p className="text-sm text-ink-muted">Müqavilələr imzalandıqdan sonra sifarişçi vəsaiti təhlükəsiz hesaba yatıracaq.</p>}
          </Card>
        </div>
      </div>

      <Modal open={decline} onClose={() => setDecline(false)} title="Dəvətdən imtina" footer={<><Button variant="ghost" onClick={() => setDecline(false)}>Geri</Button><Button variant="danger" onClick={() => act('decline', { reason }, 'İmtina göndərildi')} loading={busy === 'decline'}>İmtina et</Button></>}>
        <Field label="Səbəb (istəyə bağlı)"><Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Məs., bu müddətdə istehsal gücüm çatmır" /></Field>
      </Modal>
    </div>
  );
}
