'use client';
import { useState } from 'react';
import Link from 'next/link';
import { ClipboardList, Download, Gavel } from 'lucide-react';
import { api, useApi } from '@/components/api';
import { Button, Card, PageHeader, Select, Spinner, StatusBadge, Table, useToast } from '@/components/ui';
import { ORDER_STATUS, fmtAZN, fmtDate } from '@/lib/constants';

export default function AdminOrders() {
  const toast = useToast();
  const [status, setStatus] = useState('');
  const { data, loading, reload } = useApi<any>(`/admin/orders${status ? `?status=${status}` : ''}`);
  const resolve = async (id: number, decision: string) => { if (!confirm(decision === 'release' ? 'Vəsait icraçılara köçürülsün?' : 'Vəsait sifarişçiyə qaytarılsın?')) return; await api(`/admin/orders/${id}/resolve`, { body: { decision } }); toast('Mübahisə həll olundu'); reload(); };
  return (
    <div className="space-y-6">
      <PageHeader title="Sifarişlər və mübahisələr" icon={<ClipboardList className="h-5 w-5" />} actions={<><Select className="!w-auto" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status"><option value="">Bütün statuslar</option>{Object.entries(ORDER_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select><Button variant="secondary" href="/api/admin/export?type=orders" icon={<Download className="h-4 w-4" />}>CSV</Button></>} />
      <Card pad={false}>
        {loading || !data ? <Spinner /> : (
          <Table>
            <thead><tr><th>#</th><th>Sifariş</th><th>Sifarişçi</th><th>Növ</th><th>Həcm</th><th>İcraçılar</th><th className="text-right">Məbləğ</th><th>Son tarix</th><th>Status</th><th /></tr></thead>
            <tbody>
              {data.items.map((o: any) => (
                <tr key={o.id}>
                  <td className="text-ink-muted">{o.id}</td>
                  <td><Link href={`/panel/sifaris/${o.id}`} className="font-medium hover:text-brand">{o.title}</Link></td>
                  <td>{o.customer_name}</td><td>{{ open: 'Tender', invited: 'Dəvətli', collective: 'Kollektiv', direct: 'Birbaşa' }[o.type as string]}</td>
                  <td>{o.total_qty}</td><td>{o.executors}</td><td className="text-right">{Number(o.amount) ? fmtAZN(o.amount) : '—'}</td>
                  <td className="whitespace-nowrap">{fmtDate(o.deadline)}</td><td><StatusBadge map={ORDER_STATUS} value={o.status} /></td>
                  <td className="whitespace-nowrap">{o.status === 'disputed' && <><Button size="sm" icon={<Gavel className="h-4 w-4" />} onClick={() => resolve(o.id, 'release')}>İcraçıya</Button> <Button size="sm" variant="danger" onClick={() => resolve(o.id, 'refund')}>Qaytar</Button></>}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </div>
  );
}
