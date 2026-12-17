'use client';
import Link from 'next/link';
import { ClipboardList, PlusCircle, ShieldCheck, Layers, Wallet, CheckCircle2, Store } from 'lucide-react';
import { useApi } from '../api';
import { Button, Card, Empty, Spinner, Stat, StatusBadge, Badge } from '../ui';
import { ORDER_STATUS, fmtAZN, fmtDate } from '@/lib/constants';

export default function CustomerHome({ name }: { name: string }) {
  const { data } = useApi<any>('/orders?scope=mine');
  const { data: pay } = useApi<any>('/payments');
  const items = data?.items ?? [];
  const active = items.filter((o: any) => !['completed', 'cancelled'].includes(o.status));
  const actionNeeded = items.filter((o: any) => ['open', 'allocated', 'contracting', 'awaiting_payment', 'delivered'].includes(o.status));
  const hint: Record<string, string> = { open: 'AI ilə icraçıları seçin', allocated: 'İcraçıların cavabı gözlənilir', contracting: 'Müqavilələri imzalayın', awaiting_payment: 'Vəsaiti təhlükəsiz hesaba yatırın', delivered: 'Keyfiyyət yoxlamasını aparın' };
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div><h1 className="text-2xl font-bold tracking-tight">Xoş gəlmisiniz, {name}</h1><p className="text-ink-muted mt-1">Sifarişlərinizin vəziyyəti və növbəti addımlar.</p></div>
        <div className="flex gap-2"><Button href="/panel/sifaris/yeni" icon={<PlusCircle className="h-4 w-4" />}>Yeni sifariş</Button><Button href="/market" variant="secondary" icon={<Store className="h-4 w-4" />}>Market</Button></div>
      </div>
      {!data ? <Spinner /> : (
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
          <Stat label="Aktiv sifarişlər" value={active.length} icon={<ClipboardList className="h-5 w-5" />} />
          <Stat label="Tamamlanmış" value={items.filter((o: any) => o.status === 'completed').length} icon={<CheckCircle2 className="h-5 w-5" />} tone="green" />
          <Stat label="Təhlükəsiz hesabda" value={fmtAZN(pay?.balance?.in_escrow_out ?? 0)} icon={<ShieldCheck className="h-5 w-5" />} hint="Keyfiyyət yoxlamasına qədər" />
          <Stat label="Ödənilib" value={fmtAZN(pay?.balance?.paid_out ?? 0)} icon={<Wallet className="h-5 w-5" />} tone="amber" />
        </div>
      )}
      <Card title="Diqqət tələb edən sifarişlər" pad={false}>
        {!data ? <Spinner /> : actionNeeded.length === 0 ? <Empty icon={<CheckCircle2 />} title="Hər şey qaydasındadır" text="Gözləyən addım yoxdur." /> : (
          <div className="divide-y divide-line">
            {actionNeeded.map((o: any) => (
              <Link key={o.id} href={`/panel/sifaris/${o.id}`} className="flex flex-col sm:flex-row sm:items-center gap-3 px-5 py-4 hover:bg-brand-50/50">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand shrink-0">{o.type === 'collective' ? <Layers className="h-5 w-5" /> : <ClipboardList className="h-5 w-5" />}</span>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold">{o.title}</p>
                  <p className="text-sm text-ink-muted">{o.total_qty} vahid · son tarix {fmtDate(o.deadline)}{o.executors ? ` · ${o.executors} icraçı` : ''}{o.pending_bids ? ` · ${o.pending_bids} yeni təklif` : ''}</p>
                </div>
                <div className="flex items-center gap-3"><StatusBadge map={ORDER_STATUS} value={o.status} /><Badge tone="amber">{hint[o.status]}</Badge></div>
              </Link>
            ))}
          </div>
        )}
      </Card>
      <Card title="Kollektiv sifariş necə işləyir?">
        <ol className="grid md:grid-cols-5 gap-4 text-sm">
          {['Sifarişi yaradın (məs., 1000 dəst)', 'AI icraçıları güc, qiymət və reytinqə görə seçir', 'İcraçılar təsdiqləyir, müqavilələr imzalanır', 'Ödəniş təhlükəsiz hesaba yatırılır', 'Keyfiyyət yoxlamasından sonra ödəniş köçürülür'].map((t, i) => (
            <li key={t} className="rounded-xl bg-brand-50 p-4"><span className="grid h-7 w-7 place-items-center rounded-full bg-brand text-white text-xs font-bold">{i + 1}</span><p className="mt-2">{t}</p></li>
          ))}
        </ol>
      </Card>
    </div>
  );
}
