'use client';
import { useState } from 'react';
import { CreditCard, ShieldCheck, Wallet, Percent, Crown, Check, Info } from 'lucide-react';
import { api, useApi } from '@/components/api';
import { Button, Callout, Card, Empty, Field, Input, Modal, PageHeader, Spinner, Stat, StatusBadge, Table, useToast } from '@/components/ui';
import { PAYMENT_STATUS, PREMIUM_PRICE, fmtAZN, fmtDate } from '@/lib/constants';

const KIND: Record<string, string> = { escrow: 'Təhlükəsiz ödəniş', subscription: 'Abunəlik', payout: 'Köçürmə', refund: 'Geri qaytarma' };

export default function Payments() {
  const toast = useToast();
  const { data, loading, reload } = useApi<any>('/payments');
  const { data: me } = useApi<any>('/auth/me');
  const [sub, setSub] = useState(false);
  const [card, setCard] = useState('4169 7388 0000 1234');
  const [busy, setBusy] = useState(false);
  if (loading || !data) return <Spinner />;
  const b = data.balance;
  const isEnt = me?.user?.role === 'entrepreneur';
  const subscribe = async () => { setBusy(true); try { await api('/payments/subscribe', { body: { card } }); toast('Premium aktivləşdi'); setSub(false); reload(); location.reload(); } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); } };
  const cancel = async () => { if (!confirm('Premium abunəliyi ləğv edilsin?')) return; await api('/payments/subscribe', { body: { cancel: true } }); toast('Abunəlik ləğv edildi'); location.reload(); };
  return (
    <div className="space-y-6">
      <PageHeader title="Ödənişlər və balans" subtitle="Təhlükəsiz ödəniş: vəsait iş qəbul olunana qədər tərəfdaş bankda saxlanılır" icon={<CreditCard className="h-5 w-5" />} />
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        {isEnt ? (
          <>
            <Stat label="Gözləyən (təhlükəsiz hesabda)" value={fmtAZN(b.pending_in, 2)} icon={<ShieldCheck className="h-5 w-5" />} hint="Keyfiyyət yoxlamasından sonra köçürüləcək" />
            <Stat label="Alınıb" value={fmtAZN(b.received, 2)} icon={<Wallet className="h-5 w-5" />} tone="green" />
            <Stat label="Ödənilmiş komissiya" value={fmtAZN(b.commission_paid, 2)} icon={<Percent className="h-5 w-5" />} tone="amber" hint="3%" />
            <Stat label="Dondurulub" value={fmtAZN(b.frozen, 2)} tone="red" hint="Mübahisə zamanı" />
          </>
        ) : (
          <>
            <Stat label="Təhlükəsiz hesabda" value={fmtAZN(b.in_escrow_out, 2)} icon={<ShieldCheck className="h-5 w-5" />} />
            <Stat label="İcraçılara ödənilib" value={fmtAZN(b.paid_out, 2)} icon={<Wallet className="h-5 w-5" />} tone="green" />
            <Stat label="Əməliyyat sayı" value={data.items.length} />
            <Stat label="IBAN" value={<span className="text-base">{data.plan.iban ? `…${data.plan.iban.slice(-6)}` : '—'}</span>} />
          </>
        )}
      </div>
      {isEnt && (
        <div className="card p-6 flex flex-col md:flex-row md:items-center gap-5 bg-gradient-to-r from-white to-brand-50">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-amber-50 text-amber-500"><Crown className="h-7 w-7" /></span>
          <div className="flex-1">
            <p className="font-semibold text-lg">{data.plan.plan === 'premium' ? 'Premium aktivdir' : 'Premium paket'}</p>
            <p className="text-sm text-ink-muted">{data.plan.plan === 'premium' ? `Növbəti yenilənmə: ${fmtDate(data.plan.plan_until)}` : 'Limitsiz AI köməkçi, biznes əkizi, B2B Matching və hesabatlar — aylıq ' + PREMIUM_PRICE + ' ₼'}</p>
          </div>
          {data.plan.plan === 'premium' ? <Button variant="ghost" onClick={cancel}>Abunəliyi ləğv et</Button> : <Button onClick={() => setSub(true)} icon={<Crown className="h-4 w-4" />}>Premium-a keç</Button>}
        </div>
      )}
      <Card title="Əməliyyatlar" pad={false}>
        {!data.items.length ? <Empty icon={<CreditCard />} title="Ödəniş yoxdur" /> : (
          <Table>
            <thead><tr><th>Tarix</th><th>Növ</th><th>Sifariş</th><th>Tərəf</th><th className="text-right">Məbləğ</th><th className="text-right">Komissiya</th><th>Status</th><th>İstinad</th></tr></thead>
            <tbody>
              {data.items.map((p: any) => (
                <tr key={p.id}>
                  <td className="whitespace-nowrap">{fmtDate(p.created_at)}</td>
                  <td>{KIND[p.kind]}</td>
                  <td className="max-w-[240px] truncate">{p.order_title ?? (p.kind === 'subscription' ? 'Premium abunəlik' : '—')}</td>
                  <td>{p.payee_id === me?.user?.id ? p.payer_name : p.payee_name ?? 'Hashtag AI'}</td>
                  <td className={`text-right font-semibold whitespace-nowrap ${p.payee_id === me?.user?.id ? 'text-emerald-700' : ''}`}>{p.payee_id === me?.user?.id ? '+' : '−'}{fmtAZN(p.amount, 2)}</td>
                  <td className="text-right">{Number(p.commission) ? fmtAZN(p.commission, 2) : '—'}</td>
                  <td><StatusBadge map={PAYMENT_STATUS} value={p.status} /></td>
                  <td className="text-xs text-ink-muted font-mono">{p.provider_ref}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
      <Modal open={sub} onClose={() => setSub(false)} title="Premium abunəlik" footer={<><Button variant="ghost" onClick={() => setSub(false)}>Ləğv et</Button><Button onClick={subscribe} loading={busy}>{PREMIUM_PRICE} ₼ ödə</Button></>}>
        <ul className="space-y-2 text-sm mb-4">{['Limitsiz AI köməkçi', 'Biznes əkizi və proqnoz', 'B2B Matching və Fürsət radarı', 'PDF/Excel hesabatlar'].map((x) => <li key={x} className="flex gap-2"><Check className="h-4 w-4 text-brand" />{x}</li>)}</ul>
        <Callout tone="amber" icon={<Info className="h-5 w-5 shrink-0" />}>Demo ödəniş şlüzü — real kartdan pul çıxılmır.</Callout>
        <Field label="Kart nömrəsi" className="mt-4"><Input value={card} onChange={(e) => setCard(e.target.value)} inputMode="numeric" /></Field>
        <p className="hint">Abunəlik hər ay avtomatik yenilənir, istənilən vaxt ləğv edə bilərsiniz.</p>
      </Modal>
    </div>
  );
}
