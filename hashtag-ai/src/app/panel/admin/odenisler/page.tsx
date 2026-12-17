'use client';
import { Receipt, Download } from 'lucide-react';
import { useApi } from '@/components/api';
import { Button, Card, PageHeader, Spinner, StatusBadge, Table } from '@/components/ui';
import { PAYMENT_STATUS, fmtAZN, fmtDate } from '@/lib/constants';

export default function AdminPayments() {
  const { data, loading } = useApi<any>('/admin/payments');
  const sum = (f: (p: any) => boolean, k = 'amount') => (data?.items ?? []).filter(f).reduce((s: number, p: any) => s + Number(p[k]), 0);
  return (
    <div className="space-y-6">
      <PageHeader title="Ödənişlər" subtitle="Təhlükəsiz ödəniş hesabı, komissiyalar və abunəliklər" icon={<Receipt className="h-5 w-5" />} actions={<Button variant="secondary" href="/api/admin/export?type=payments" icon={<Download className="h-4 w-4" />}>CSV</Button>} />
      {data && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[['Təhlükəsiz hesabda', sum((p) => p.status === 'held')], ['Dondurulub', sum((p) => p.status === 'frozen')], ['Köçürülüb', sum((p) => p.status === 'released')], ['Komissiya gəliri', sum((p) => p.status === 'released', 'commission')]].map(([l, v]) => <div key={l as string} className="card p-5"><p className="text-sm text-ink-muted">{l}</p><p className="text-2xl font-bold mt-1">{fmtAZN(v as number, 2)}</p></div>)}
        </div>
      )}
      <Card pad={false}>
        {loading || !data ? <Spinner /> : (
          <Table>
            <thead><tr><th>Tarix</th><th>Növ</th><th>Sifariş</th><th>Ödəyən</th><th>Alan</th><th className="text-right">Məbləğ</th><th className="text-right">Komissiya</th><th>Status</th><th>Provayder</th></tr></thead>
            <tbody>
              {data.items.map((p: any) => (
                <tr key={p.id}><td className="whitespace-nowrap">{fmtDate(p.created_at)}</td><td>{{ escrow: 'Təhlükəsiz', subscription: 'Abunəlik', payout: 'Köçürmə', refund: 'Qaytarma' }[p.kind as string]}</td>
                  <td className="max-w-[220px] truncate">{p.order_title ?? '—'}</td><td>{p.payer_name}</td><td>{p.payee_name ?? 'Hashtag AI'}</td>
                  <td className="text-right font-semibold">{fmtAZN(p.amount, 2)}</td><td className="text-right">{fmtAZN(p.commission, 2)}</td><td><StatusBadge map={PAYMENT_STATUS} value={p.status} /></td>
                  <td className="text-xs text-ink-muted">{p.provider} · {p.provider_ref}</td></tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </div>
  );
}
