'use client';
import { useState } from 'react';
import { ScrollText } from 'lucide-react';
import { useApi } from '@/components/api';
import { Badge, Card, PageHeader, Spinner, Table, Tabs } from '@/components/ui';

export default function Journal() {
  const [tab, setTab] = useState<'audit' | 'messages'>('audit');
  const { data: audit } = useApi<any>('/admin/audit');
  const { data: msgs } = useApi<any>('/admin/messages');
  return (
    <div className="space-y-6">
      <PageHeader title="Jurnal" subtitle="Audit jurnalı (kim, nə vaxt, nəyi dəyişdi) və xarici kanallara göndərilən mesajlar" icon={<ScrollText className="h-5 w-5" />} />
      <Tabs value={tab} onChange={setTab} items={[{ value: 'audit', label: 'Audit jurnalı' }, { value: 'messages', label: 'SMS / WhatsApp' }]} />
      <Card pad={false}>
        {tab === 'audit' ? (!audit ? <Spinner /> : (
          <Table><thead><tr><th>Vaxt</th><th>İstifadəçi</th><th>Əməliyyat</th><th>Obyekt</th><th>Detallar</th></tr></thead>
            <tbody>{audit.items.map((a: any) => <tr key={a.id}><td className="whitespace-nowrap text-xs">{new Date(a.created_at).toLocaleString('az-AZ')}</td><td>{a.full_name ?? '—'}</td><td><Badge tone="gray">{a.action}</Badge></td><td>{a.entity ? `${a.entity} #${a.entity_id}` : '—'}</td><td className="text-xs font-mono text-ink-muted max-w-[320px] truncate">{a.details ? JSON.stringify(a.details) : ''}</td></tr>)}</tbody></Table>
        )) : (!msgs ? <Spinner /> : (
          <Table><thead><tr><th>Vaxt</th><th>Kanal</th><th>Alıcı</th><th>Mesaj</th><th>Provayder</th></tr></thead>
            <tbody>{msgs.items.map((m: any) => <tr key={m.id}><td className="whitespace-nowrap text-xs">{new Date(m.created_at).toLocaleString('az-AZ')}</td><td><Badge tone={m.channel === 'whatsapp' ? 'green' : 'blue'}>{m.channel}</Badge></td><td className="text-sm">{m.full_name ?? m.target}</td><td className="text-sm max-w-[420px]">{m.body}</td><td><Badge tone={m.provider === 'demo' ? 'amber' : 'green'}>{m.provider}</Badge></td></tr>)}</tbody></Table>
        ))}
      </Card>
    </div>
  );
}
