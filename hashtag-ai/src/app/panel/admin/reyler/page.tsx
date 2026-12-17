'use client';
import { Star, Flag, EyeOff, Eye, Check } from 'lucide-react';
import { api, useApi } from '@/components/api';
import { Badge, Button, Card, PageHeader, Spinner, Stars, useToast } from '@/components/ui';
import { fmtDate } from '@/lib/constants';

export default function AdminReviews() {
  const toast = useToast();
  const { data, loading, reload } = useApi<any>('/admin/reviews');
  const mod = async (r: any, hidden: boolean) => { await api(`/admin/reviews/${r.id}`, { method: 'PATCH', body: { hidden } }); toast(hidden ? 'Rəy gizlədildi, reytinq yenidən hesablandı' : 'Qərar qeydə alındı'); reload(); };
  return (
    <div className="space-y-6">
      <PageHeader title="Rəy moderasiyası" subtitle="Şikayət olunan rəylər yuxarıda göstərilir" icon={<Star className="h-5 w-5" />} />
      <Card pad={false}>
        {loading || !data ? <Spinner /> : data.items.map((r: any) => (
          <div key={r.id} className={`p-5 border-b border-line last:border-0 ${r.hidden ? 'opacity-60' : ''}`}>
            <div className="flex flex-wrap items-center gap-2">
              <b>{r.from_name}</b><span className="text-ink-muted">→</span><b>{r.to_name}</b><span className="text-sm text-ink-muted">· {r.order_title}</span>
              <span className="ml-auto flex items-center gap-2">{r.reported && <Badge tone="red"><Flag className="h-3 w-3" />Şikayət</Badge>}{r.hidden && <Badge tone="gray">Gizlədilib</Badge>}{!r.published && <Badge tone="amber">Dərc gözləyir</Badge>}<Stars value={Number(r.rating)} size={15} /></span>
            </div>
            <p className="text-ink-soft mt-2">{r.comment}</p>
            <div className="flex items-center gap-2 mt-3 text-xs text-ink-muted">
              <span>{fmtDate(r.created_at)}</span>
              <span className="flex-1" />
              {r.reported && !r.hidden && <Button size="sm" variant="ghost" icon={<Check className="h-4 w-4" />} onClick={() => mod(r, false)}>Şikayəti rədd et</Button>}
              <Button size="sm" variant={r.hidden ? 'soft' : 'danger'} icon={r.hidden ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />} onClick={() => mod(r, !r.hidden)}>{r.hidden ? 'Bərpa et' : 'Gizlət'}</Button>
            </div>
          </div>
        ))}
      </Card>
    </div>
  );
}
