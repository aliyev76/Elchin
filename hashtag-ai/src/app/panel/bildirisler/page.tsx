'use client';
import Link from 'next/link';
import { Bell, MessageSquare, Smartphone, CheckCheck } from 'lucide-react';
import { api, useApi } from '@/components/api';
import { Badge, Button, Card, Empty, PageHeader, Spinner, cx } from '@/components/ui';

const ago = (d: string) => { const m = Math.round((Date.now() - new Date(d).getTime()) / 60000); return m < 1 ? 'indicə' : m < 60 ? `${m} dəq əvvəl` : m < 1440 ? `${Math.round(m / 60)} saat əvvəl` : `${Math.round(m / 1440)} gün əvvəl`; };

export default function Notifications() {
  const { data, loading, reload } = useApi<any>('/notifications');
  const { data: msgs } = useApi<any>('/messages');
  const readAll = async () => { await api('/notifications', { method: 'PATCH', body: {} }); reload(); };
  return (
    <div className="space-y-6">
      <PageHeader title="Bildirişlər" subtitle="Platforma, SMS və WhatsApp bildirişləri" icon={<Bell className="h-5 w-5" />} actions={<Button variant="secondary" onClick={readAll} icon={<CheckCheck className="h-4 w-4" />}>Hamısını oxunmuş et</Button>} />
      <div className="grid xl:grid-cols-[1.5fr_1fr] gap-6">
        <Card pad={false}>
          {loading ? <Spinner /> : !data?.items?.length ? <Empty icon={<Bell />} title="Bildiriş yoxdur" /> : data.items.map((n: any) => (
            <Link key={n.id} href={n.link ?? '#'} onClick={() => api('/notifications', { method: 'PATCH', body: { id: n.id } })} className={cx('flex gap-3 px-5 py-4 border-b border-line last:border-0 hover:bg-brand-50/50', !n.read && 'bg-brand-50/40')}>
              <span className={cx('mt-1.5 h-2.5 w-2.5 rounded-full shrink-0', n.read ? 'bg-transparent' : 'bg-brand')} />
              <div className="flex-1"><p className="font-medium">{n.title}</p>{n.body && <p className="text-sm text-ink-muted mt-0.5">{n.body}</p>}<p className="text-xs text-ink-muted mt-1">{ago(n.created_at)}</p></div>
            </Link>
          ))}
        </Card>
        <Card title="SMS və WhatsApp jurnalı" subtitle="Demo rejimdə mesajlar göndərilmir, burada qeydə alınır">
          {!msgs?.items?.length ? <p className="text-sm text-ink-muted">Mesaj yoxdur.</p> : msgs.items.map((m: any) => (
            <div key={m.id} className="flex gap-3 py-3 border-b border-line last:border-0 text-sm">
              {m.channel === 'whatsapp' ? <MessageSquare className="h-4 w-4 text-emerald-600 mt-0.5" /> : <Smartphone className="h-4 w-4 text-brand mt-0.5" />}
              <div className="flex-1"><p>{m.body}</p><p className="text-xs text-ink-muted mt-0.5">{m.channel.toUpperCase()} · {m.target} · {ago(m.created_at)} <Badge tone={m.status === 'simulated' ? 'amber' : 'green'} className="ml-1">{m.status === 'simulated' ? 'demo' : 'göndərilib'}</Badge></p></div>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}
