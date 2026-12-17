'use client';
import { Inbox, Check } from 'lucide-react';
import { api, useApi } from '@/components/api';
import { Badge, Button, Card, Empty, PageHeader, Spinner } from '@/components/ui';
import { fmtDate } from '@/lib/constants';

export default function Contacts() {
  const { data, loading, reload } = useApi<any>('/admin/contacts');
  const done = async (id: number) => { await api(`/admin/contacts/${id}`, { method: 'PATCH', body: {} }); reload(); };
  return (
    <div className="space-y-6">
      <PageHeader title="Müraciətlər" subtitle="Saytdakı əlaqə formasından daxil olan sorğular" icon={<Inbox className="h-5 w-5" />} />
      <Card pad={false}>
        {loading || !data ? <Spinner /> : !data.items.length ? <Empty icon={<Inbox />} title="Müraciət yoxdur" /> : data.items.map((c: any) => (
          <div key={c.id} className={`flex flex-wrap items-start gap-3 p-5 border-b border-line last:border-0 ${c.handled ? 'opacity-60' : ''}`}>
            <div className="flex-1 min-w-[240px]"><p className="font-semibold">{c.name} <Badge tone="blue" className="ml-1">{c.kind}</Badge></p><p className="text-sm text-ink-muted">{c.contact} · {fmtDate(c.created_at)}</p>{c.note && <p className="text-sm mt-2">{c.note}</p>}</div>
            {c.handled ? <Badge tone="green">Cavablandırılıb</Badge> : <Button size="sm" variant="soft" icon={<Check className="h-4 w-4" />} onClick={() => done(c.id)}>Cavablandırıldı</Button>}
          </div>
        ))}
      </Card>
    </div>
  );
}
