'use client';
import { useState } from 'react';
import Link from 'next/link';
import { ClipboardList, PlusCircle, Layers } from 'lucide-react';
import { useApi } from '@/components/api';
import { Badge, Button, Card, Empty, PageHeader, Progress, Spinner, StatusBadge, Table, Tabs } from '@/components/ui';
import { ALLOC_STATUS, ORDER_STATUS, CONTRACT_STATUS, PAYMENT_STATUS, fmtAZN, fmtDate } from '@/lib/constants';

export default function MyOrders() {
  const { data: me } = useApi<any>('/auth/me');
  const isEnt = me?.user?.role === 'entrepreneur';
  const [tab, setTab] = useState<'exec' | 'mine' | null>(null);
  const t = tab ?? (isEnt ? 'exec' : 'mine');
  const { data: ex, loading: le } = useApi<any>(isEnt ? '/orders?scope=executing' : null);
  const { data: mine, loading: lm } = useApi<any>(me ? '/orders?scope=mine' : null);
  if (!me) return <Spinner />;
  return (
    <div className="space-y-6">
      <PageHeader title="Sifarişlərim" subtitle={isEnt ? 'İcra etdiyiniz paylar və verdiyiniz sifarişlər' : 'Yerləşdirdiyiniz sifarişlər və tenderlər'} icon={<ClipboardList className="h-5 w-5" />}
        actions={<Button href="/panel/sifaris/yeni" icon={<PlusCircle className="h-4 w-4" />}>Yeni sifariş</Button>} />
      {isEnt && <Tabs value={t} onChange={setTab} items={[{ value: 'exec', label: 'İcra etdiklərim', count: ex?.items?.length }, { value: 'mine', label: 'Verdiyim sifarişlər', count: mine?.items?.length }]} />}
      {t === 'exec' ? (
        <Card pad={false}>
          {le ? <Spinner /> : !ex?.items?.length ? <Empty icon={<ClipboardList />} title="İcra etdiyiniz sifariş yoxdur" action={<Button size="sm" href="/panel/tenderler">Tenderlərə bax</Button>} /> : (
            <Table>
              <thead><tr><th>Sifariş</th><th>Sifarişçi</th><th>Pay</th><th className="text-right">Məbləğ</th><th>Son tarix</th><th>İrəliləyiş</th><th>Status</th><th>Müqavilə / ödəniş</th></tr></thead>
              <tbody>
                {ex.items.map((a: any) => (
                  <tr key={a.id} className="hover:bg-brand-50/40">
                    <td><Link href={`/panel/icra/${a.id}`} className="font-medium hover:text-brand">{a.title}</Link>{a.order_type === 'collective' && <Badge tone="violet" className="ml-2"><Layers className="h-3 w-3" />Kollektiv</Badge>}</td>
                    <td>{a.customer_name}</td>
                    <td className="whitespace-nowrap">{a.qty} {a.unit}</td>
                    <td className="text-right font-semibold whitespace-nowrap">{fmtAZN(a.amount)}</td>
                    <td className="whitespace-nowrap">{fmtDate(a.due_date)}</td>
                    <td className="min-w-[110px]"><Progress value={a.progress} /><span className="text-xs text-ink-muted">{a.progress}%</span></td>
                    <td><StatusBadge map={ALLOC_STATUS} value={a.status} /></td>
                    <td className="space-x-1 whitespace-nowrap">{a.contract_status && <StatusBadge map={CONTRACT_STATUS} value={a.contract_status} />}{a.payment_status && <StatusBadge map={PAYMENT_STATUS} value={a.payment_status} />}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
      ) : (
        <Card pad={false}>
          {lm ? <Spinner /> : !mine?.items?.length ? <Empty icon={<ClipboardList />} title="Hələ sifariş verməmisiniz" action={<Button size="sm" href="/panel/sifaris/yeni">Sifariş yarat</Button>} /> : (
            <Table>
              <thead><tr><th>Sifariş</th><th>Növ</th><th>Həcm</th><th>İcraçılar</th><th className="text-right">Məbləğ</th><th>Son tarix</th><th>Status</th></tr></thead>
              <tbody>
                {mine.items.map((o: any) => (
                  <tr key={o.id} className="hover:bg-brand-50/40">
                    <td><Link href={`/panel/sifaris/${o.id}`} className="font-medium hover:text-brand">{o.title}</Link>{o.pending_bids > 0 && <Badge tone="amber" className="ml-2">{o.pending_bids} təklif</Badge>}</td>
                    <td>{{ open: 'Açıq tender', invited: 'Dəvətli', collective: 'Kollektiv (AI)', direct: 'Birbaşa' }[o.type as string]}</td>
                    <td>{o.total_qty}</td><td>{o.executors}</td>
                    <td className="text-right font-semibold">{o.allocated_amount ? fmtAZN(o.allocated_amount) : '—'}</td>
                    <td className="whitespace-nowrap">{fmtDate(o.deadline)}</td>
                    <td><StatusBadge map={ORDER_STATUS} value={o.status} /></td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
      )}
    </div>
  );
}
