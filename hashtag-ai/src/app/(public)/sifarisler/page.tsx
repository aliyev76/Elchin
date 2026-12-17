'use client';
import { useState } from 'react';
import Link from 'next/link';
import { ClipboardList, MapPin, CalendarDays, Layers } from 'lucide-react';
import { useApi } from '@/components/api';
import { Badge, Empty, Select, Spinner, Button } from '@/components/ui';
import { SECTORS, fmtAZN, fmtDate, sectorName } from '@/lib/constants';

export default function PublicOrders() {
  const [category, setCategory] = useState('');
  const [type, setType] = useState('');
  const { data, loading } = useApi<any>(`/orders?${new URLSearchParams({ ...(category ? { category } : {}), ...(type ? { type } : {}) })}`);
  return (
    <div className="container-x py-10">
      <p className="text-sm font-semibold text-brand uppercase tracking-wider">Sifarişlər və tenderlər</p>
      <h1 className="text-3xl font-bold tracking-tight mt-1">Açıq sifarişlər</h1>
      <p className="text-ink-muted mt-2">Təsdiqlənmiş sahibkarlar təklif verə bilər. Kollektiv sifarişlər AI tərəfindən bir neçə icraçı arasında bölüşdürülür.</p>
      <div className="flex flex-wrap gap-3 mt-6">
        <Select className="!w-auto" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Sahə"><option value="">Bütün sahələr</option>{SECTORS.map((s) => <option key={s.key} value={s.key}>{s.name}</option>)}</Select>
        <Select className="!w-auto" value={type} onChange={(e) => setType(e.target.value)} aria-label="Növ"><option value="">Bütün növlər</option><option value="open">Açıq tender</option><option value="collective">Kollektiv sifariş</option></Select>
      </div>
      {loading ? <Spinner /> : !data?.items?.length ? <Empty icon={<ClipboardList />} title="Açıq sifariş yoxdur" /> : (
        <div className="grid md:grid-cols-2 gap-4 mt-6">
          {data.items.map((o: any) => (
            <div key={o.id} className="card p-5 flex flex-col">
              <div className="flex items-start justify-between gap-3">
                <div><p className="font-semibold text-lg leading-snug">{o.title}</p><p className="text-sm text-ink-muted mt-0.5">{o.customer_name}</p></div>
                {o.type === 'collective' ? <Badge tone="violet"><Layers className="h-3 w-3" />Kollektiv</Badge> : <Badge>Açıq tender</Badge>}
              </div>
              <p className="text-sm text-ink-soft mt-3 line-clamp-2">{o.description}</p>
              <div className="flex flex-wrap gap-1.5 mt-3">{(o.items ?? []).map((i: any) => <Badge key={i.id} tone="gray">{i.name}: {i.qty} {i.unit}</Badge>)}</div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-muted mt-4">
                <span className="flex items-center gap-1"><MapPin className="h-4 w-4" />{o.region}</span>
                <span className="flex items-center gap-1"><CalendarDays className="h-4 w-4" />{fmtDate(o.deadline)}</span>
                {o.budget && <span>Büdcə: <b className="text-ink">{fmtAZN(o.budget)}</b></span>}
                <span>{o.bids} təklif</span>
              </div>
              <div className="mt-4 pt-4 border-t border-line flex justify-between items-center">
                <span className="text-xs text-ink-muted">{sectorName(o.category)}</span>
                <Button size="sm" href="/panel/tenderler">Təklif ver</Button>
              </div>
            </div>
          ))}
        </div>
      )}
      <p className="text-sm text-ink-muted mt-8">Sifarişçisiniz? <Link href="/qeydiyyat" className="link">Qeydiyyatdan keçin</Link> və öz sifarişinizi yerləşdirin.</p>
    </div>
  );
}
