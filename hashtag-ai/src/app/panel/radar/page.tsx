'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Radar, MapPin, CalendarDays, FileText, Star, X, Copy, ArrowRight } from 'lucide-react';
import { api, useApi } from '@/components/api';
import { Badge, Button, Empty, Modal, PageHeader, Spinner, Tabs, Textarea, useToast } from '@/components/ui';
import { fmtAZN, fmtDate } from '@/lib/constants';

export default function RadarPage() {
  const toast = useToast();
  const { data, loading, reload } = useApi<any>('/radar');
  const [filter, setFilter] = useState<'all' | 'external' | 'platform' | 'saved'>('all');
  const [offer, setOffer] = useState<{ title: string; text: string; mode: string } | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const act = async (o: any, action: string) => {
    setBusy(o.id);
    try {
      const r = await api(`/radar/${o.id}`, { body: { action } });
      if (action === 'offer') setOffer({ title: o.title, text: r.text, mode: r.mode });
      else toast(action === 'dismiss' ? 'Gizlədildi' : 'Seçilmişlərə əlavə edildi');
      reload();
    } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(null); }
  };
  if (loading || !data) return <Spinner />;
  const items = data.items.filter((o: any) => o.my_status !== 'dismissed').filter((o: any) => filter === 'all' || (filter === 'saved' ? ['interested', 'offer'].includes(o.my_status) : o.source_type === filter));
  return (
    <div className="space-y-6">
      <PageHeader title="AI Opportunity Radar" subtitle="Açıq elanlar, tədbir təqvimi, satınalma sorğuları və platformadaxili tələbat əsasında sizə uyğun fürsətlər" icon={<Radar className="h-5 w-5" />} />
      <Tabs value={filter} onChange={setFilter} items={[{ value: 'all', label: 'Hamısı', count: data.items.length }, { value: 'external', label: 'Xarici fürsətlər' }, { value: 'platform', label: 'Platforma sifarişləri' }, { value: 'saved', label: 'Seçilmişlər' }]} />
      {!items.length ? <Empty icon={<Radar />} title="Fürsət yoxdur" /> : (
        <div className="grid xl:grid-cols-2 gap-4">
          {items.map((o: any) => (
            <div key={`${o.source_type}-${o.id}`} className="card p-5 flex flex-col">
              <div className="flex items-start gap-3">
                <div className="relative grid h-14 w-14 place-items-center shrink-0">
                  <svg viewBox="0 0 36 36" className="h-14 w-14 -rotate-90"><circle cx="18" cy="18" r="15.5" fill="none" stroke="#E3EEFF" strokeWidth="3.5" /><circle cx="18" cy="18" r="15.5" fill="none" stroke="#1451BA" strokeWidth="3.5" strokeDasharray={`${o.relevance * 0.974} 100`} strokeLinecap="round" /></svg>
                  <span className="absolute text-sm font-bold">{o.relevance}%</span>
                </div>
                <div className="flex-1">
                  <div className="flex flex-wrap gap-1.5"><Badge tone={o.source_type === 'platform' ? 'violet' : 'blue'}>{o.kind}</Badge>{o.my_status === 'interested' && <Badge tone="amber"><Star className="h-3 w-3" />Seçilib</Badge>}{o.my_status === 'offer' && <Badge tone="green"><FileText className="h-3 w-3" />Təklif hazırdır</Badge>}</div>
                  <p className="font-semibold mt-1.5">{o.title}</p>
                </div>
              </div>
              <p className="text-sm text-ink-soft mt-3">{o.description}</p>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-muted mt-3">
                <span className="flex items-center gap-1"><MapPin className="h-4 w-4" />{o.region} · {o.dist} km</span>
                <span className="flex items-center gap-1"><CalendarDays className="h-4 w-4" />{fmtDate(o.deadline)}</span>
                {o.value && <span>Təxmini dəyər: <b className="text-ink">{fmtAZN(o.value)}</b></span>}
                <span>Mənbə: {o.source}</span>
              </div>
              <div className="flex flex-wrap gap-2 mt-auto pt-4">
                {o.source_type === 'platform' ? <Button size="sm" href="/panel/tenderler" icon={<ArrowRight className="h-4 w-4" />}>Tenderə keç</Button> : (
                  <>
                    <Button size="sm" loading={busy === o.id} icon={<FileText className="h-4 w-4" />} onClick={() => (o.offer_text ? setOffer({ title: o.title, text: o.offer_text, mode: 'saved' }) : act(o, 'offer'))}>{o.offer_text ? 'Təklifə bax' : 'Kommersiya təklifi hazırla'}</Button>
                    {o.my_status !== 'interested' && <Button size="sm" variant="secondary" icon={<Star className="h-4 w-4" />} onClick={() => act(o, 'interested')}>Maraqlıdır</Button>}
                    <Button size="sm" variant="ghost" icon={<X className="h-4 w-4" />} onClick={() => act(o, 'dismiss')}>Gizlət</Button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      <Modal wide open={!!offer} onClose={() => setOffer(null)} title="Kommersiya təklifi" footer={<><Button variant="ghost" onClick={() => setOffer(null)}>Bağla</Button><Button icon={<Copy className="h-4 w-4" />} onClick={() => { navigator.clipboard.writeText(offer!.text); toast('Kopyalandı'); }}>Kopyala</Button></>}>
        {offer && <><p className="text-sm text-ink-muted mb-3">{offer.title} · {offer.mode === 'llm' ? 'Dil modeli ilə hazırlanıb' : 'AI şablonu ilə hazırlanıb'} — göndərməzdən əvvəl redaktə edin.</p><Textarea value={offer.text} onChange={(e) => setOffer({ ...offer, text: e.target.value })} className="min-h-[360px] text-sm" /></>}
      </Modal>
      <p className="text-xs text-ink-muted">Xarici fürsətlər nümayiş üçün sintetik məlumatdır. <Link href="/panel/xerite" className="link">Regional tələbat xəritəsinə bax</Link>.</p>
    </div>
  );
}
