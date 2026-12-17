'use client';
import { useState } from 'react';
import { Gavel, MapPin, CalendarDays, Layers, Send, CheckCircle2 } from 'lucide-react';
import { api, useApi } from '@/components/api';
import { Badge, Button, Callout, Empty, Field, Input, Modal, PageHeader, Select, Spinner, Textarea, useToast } from '@/components/ui';
import { SECTORS, fmtAZN, fmtDate, sectorName } from '@/lib/constants';

export default function TendersPage() {
  const toast = useToast();
  const { data: me } = useApi<any>('/auth/me');
  const [category, setCategory] = useState<string | null>(null);
  const cat = category ?? me?.user?.sector ?? '';
  const { data, loading, reload } = useApi<any>(me ? `/orders?${new URLSearchParams(cat ? { category: cat } : {})}` : null);
  const [bid, setBid] = useState<any>(null);
  const [sending, setSending] = useState(false);
  const submit = async () => {
    setSending(true);
    try {
      await api(`/orders/${bid.order.id}/bids`, { body: { order_item_id: bid.item.id, qty: bid.qty, unit_price: bid.unit_price, lead_days: bid.lead_days, note: bid.note } });
      toast('Təklifiniz göndərildi'); setBid(null); reload();
    } catch (e: any) { toast(e.message, 'error'); } finally { setSending(false); }
  };
  return (
    <div className="space-y-6">
      <PageHeader title="Tenderlər və açıq sifarişlər" subtitle="Sahənizə uyğun sifarişlərə təklif verin. Kollektiv sifarişlərdə AI sizi avtomatik də dəvət edə bilər." icon={<Gavel className="h-5 w-5" />}
        actions={<Select className="!w-auto" value={cat} onChange={(e) => setCategory(e.target.value)} aria-label="Sahə"><option value="">Bütün sahələr</option>{SECTORS.map((s) => <option key={s.key} value={s.key}>{s.name}</option>)}</Select>} />
      {me?.user?.verification_status !== 'verified' && me && <Callout tone="amber">Tenderlərdə iştirak üçün profiliniz təsdiqlənməlidir.</Callout>}
      {loading || !data ? <Spinner /> : !data.items.length ? <Empty icon={<Gavel />} title="Bu sahədə açıq sifariş yoxdur" text="Başqa sahəni seçin və ya Fürsət radarına baxın." /> : (
        <div className="grid xl:grid-cols-2 gap-4">
          {data.items.map((o: any) => (
            <div key={o.id} className="card p-5">
              <div className="flex items-start justify-between gap-3">
                <div><p className="font-semibold text-lg leading-snug">{o.title}</p><p className="text-sm text-ink-muted">{o.customer_name} · reytinq {Number(o.customer_rating).toFixed(1)}</p></div>
                {o.type === 'collective' ? <Badge tone="violet"><Layers className="h-3 w-3" />Kollektiv</Badge> : <Badge>Açıq tender</Badge>}
              </div>
              <p className="text-sm text-ink-soft mt-2">{o.description}</p>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-muted mt-3">
                <span className="flex items-center gap-1"><MapPin className="h-4 w-4" />{o.region}</span>
                <span className="flex items-center gap-1"><CalendarDays className="h-4 w-4" />{fmtDate(o.deadline)}</span>
                {o.budget && <span>Büdcə {fmtAZN(o.budget)}</span>}<span>{o.bids} təklif</span>
              </div>
              <div className="mt-4 space-y-2">
                {(o.items ?? []).map((i: any) => (
                  <div key={i.id} className="flex items-center gap-3 rounded-xl bg-brand-50 px-3 py-2.5">
                    <div className="flex-1 text-sm"><b>{i.name}</b> — {i.qty} {i.unit}<span className="text-ink-muted"> · {sectorName(i.category)}{i.target_price ? ` · hədəf ${i.target_price} ₼` : ''}</span></div>
                    {o.my_bids > 0 ? <Badge tone="green"><CheckCircle2 className="h-3 w-3" />Təklif verilib</Badge> : <Button size="sm" onClick={() => setBid({ order: o, item: i, qty: i.qty, unit_price: i.target_price ?? '', lead_days: 5, note: '' })}>Təklif ver</Button>}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
      <Modal open={!!bid} onClose={() => setBid(null)} title="Təklif ver" footer={<><Button variant="ghost" onClick={() => setBid(null)}>Ləğv et</Button><Button onClick={submit} loading={sending} icon={<Send className="h-4 w-4" />}>Göndər</Button></>}>
        {bid && (
          <div className="grid gap-4">
            <p className="text-sm"><b>{bid.order.title}</b><br /><span className="text-ink-muted">{bid.item.name}: {bid.item.qty} {bid.item.unit}</span></p>
            <div className="grid grid-cols-2 gap-3">
              <Field label={`Miqdar (${bid.item.unit})`} hint={`Ən çoxu ${bid.item.qty}`}><Input type="number" min={1} max={bid.item.qty} value={bid.qty} onChange={(e) => setBid({ ...bid, qty: e.target.value })} /></Field>
              <Field label="Vahid qiyməti (₼)"><Input type="number" step="0.01" min={0} value={bid.unit_price} onChange={(e) => setBid({ ...bid, unit_price: e.target.value })} /></Field>
              <Field label="İcra müddəti (gün)"><Input type="number" min={0} value={bid.lead_days} onChange={(e) => setBid({ ...bid, lead_days: e.target.value })} /></Field>
              <div className="rounded-xl bg-brand-50 p-3 text-sm self-end"><p className="text-ink-muted">Ümumi</p><p className="font-bold text-lg">{fmtAZN(Number(bid.qty) * Number(bid.unit_price || 0), 2)}</p></div>
            </div>
            <Field label="Qeyd"><Textarea value={bid.note} onChange={(e) => setBid({ ...bid, note: e.target.value })} placeholder="Keyfiyyət sənədləri, çatdırılma şərtləri…" className="min-h-[70px]" /></Field>
          </div>
        )}
      </Modal>
    </div>
  );
}
