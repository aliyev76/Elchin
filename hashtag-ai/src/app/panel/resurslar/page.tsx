'use client';
import { useState } from 'react';
import { Share2, Plus, MapPin, Gauge, Check, X, Send } from 'lucide-react';
import { api, useApi } from '@/components/api';
import { Badge, Button, Card, Empty, Field, Input, Modal, PageHeader, Progress, Select, Spinner, Stat, useToast } from '@/components/ui';
import { fmtAZN, fmtDate, sectorName } from '@/lib/constants';

export default function ResourcesPage() {
  const toast = useToast();
  const { data, loading, reload } = useApi<any>('/resources');
  const { data: me } = useApi<any>('/auth/me');
  const [post, setPost] = useState<any>(null);
  const create = async () => { try { await api('/resources', { body: post }); toast('Elan dərc olundu'); setPost(null); reload(); } catch (e: any) { toast(e.message, 'error'); } };
  const deal = async (p: any) => { try { await api(`/resources/${p.id}/deal`, { body: {} }); toast('Təklifiniz göndərildi'); reload(); } catch (e: any) { toast(e.message, 'error'); } };
  const respond = async (id: number, status: string) => { await api(`/resource-deals/${id}`, { method: 'PATCH', body: { status } }); toast('Yeniləndi'); reload(); };
  const close = async (id: number) => { await api(`/resources/${id}`, { method: 'PATCH', body: {} }); reload(); };
  if (loading || !data) return <Spinner />;
  const c = data.capacity;
  const myId = me?.user?.id;
  return (
    <div className="space-y-6">
      <PageHeader title="AI Resource Sharing" subtitle="Boş qalan istehsal gücünüzü yaxınlıqdakı sahibkarların sifarişləri ilə gəlirə çevirin" icon={<Share2 className="h-5 w-5" />}
        actions={<Button icon={<Plus className="h-4 w-4" />} onClick={() => setPost({ kind: 'offer', title: '', qty: '', unit: 'ədəd/gün', price: '' })}>Elan yerləşdir</Button>} />
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <Stat label="Gündəlik güc" value={c.daily} icon={<Gauge className="h-5 w-5" />} hint="profilinizə görə" />
        <Stat label="Aylıq güc" value={c.monthly} hint="26 iş günü" />
        <Stat label="Cari öhdəliklər" value={c.committed} tone="amber" hint={`${c.utilization}% yüklənmə`} />
        <Stat label="Boş güc (ay)" value={c.free} tone="green" hint="Paylaşıla bilər" />
      </div>
      <Card><div className="flex items-center gap-4"><span className="text-sm w-32">Yüklənmə</span><div className="flex-1"><Progress value={c.utilization} tone={c.utilization > 85 ? 'amber' : 'blue'} /></div><b>{c.utilization}%</b></div></Card>
      <Card title="AI uyğunluqları" subtitle="Sahənizdə əlavə gücə ehtiyacı olan yaxın sahibkarlar">
        {!data.matches.length ? <Empty icon={<Share2 />} title="Hazırda uyğun sorğu yoxdur" /> : (
          <div className="grid md:grid-cols-2 gap-4">
            {data.matches.map((p: any) => (
              <div key={p.id} className="rounded-2xl border border-brand-200 bg-brand-50/40 p-5">
                <p className="font-semibold">{p.title}</p>
                <p className="text-sm text-ink-muted mt-1 flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{p.full_name} · {p.region} · {p.dist} km</p>
                <p className="text-sm mt-3">Yaxınlığınızdakı sahibkarın əlavə <b>{p.qty} {p.unit}</b> ehtiyacı var. Sizin boş gücünüz buna uyğundur. Təklif olunan xidmət haqqı: <b>{p.price ? fmtAZN(p.price) : 'razılaşma ilə'}</b>.</p>
                <Button size="sm" className="mt-4" icon={<Send className="h-4 w-4" />} disabled={p.deals > 0} onClick={() => deal(p)}>{p.deals > 0 ? 'Təklif göndərilib' : 'Gücümü təklif et'}</Button>
              </div>
            ))}
          </div>
        )}
      </Card>
      {data.deals.length > 0 && (
        <Card title="Razılaşmalarım">
          {data.deals.map((d: any) => (
            <div key={d.id} className="flex flex-wrap items-center gap-3 py-3 border-b border-line last:border-0 text-sm">
              <span className="flex-1 min-w-[220px]"><b>{d.title}</b><br /><span className="text-ink-muted">Verən: {d.provider_name} · Alan: {d.requester_name} · {d.qty} {d.unit}{d.price ? ` · ${fmtAZN(d.price)}` : ''}</span></span>
              <Badge tone={d.status === 'accepted' ? 'blue' : d.status === 'completed' ? 'green' : d.status === 'declined' ? 'red' : 'amber'}>{{ proposed: 'Təklif edilib', accepted: 'Qəbul edilib', declined: 'Rədd edilib', completed: 'Tamamlanıb' }[d.status as string]}</Badge>
              {d.status === 'proposed' && d.requester_id === myId && <><Button size="sm" icon={<Check className="h-4 w-4" />} onClick={() => respond(d.id, 'accepted')}>Qəbul et</Button><Button size="sm" variant="ghost" icon={<X className="h-4 w-4" />} onClick={() => respond(d.id, 'declined')}>Rədd et</Button></>}
              {d.status === 'accepted' && <Button size="sm" variant="secondary" onClick={() => respond(d.id, 'completed')}>Tamamlandı</Button>}
            </div>
          ))}
        </Card>
      )}
      <Card title="Bütün elanlar" pad={false}>
        <div className="divide-y divide-line">
          {data.posts.map((p: any) => (
            <div key={p.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
              <Badge tone={p.kind === 'offer' ? 'green' : 'violet'}>{p.kind === 'offer' ? 'Boş güc' : 'Güc lazımdır'}</Badge>
              <div className="flex-1 min-w-[220px]"><p className="font-medium text-sm">{p.title}</p><p className="text-xs text-ink-muted">{p.full_name} · {p.region} · {p.dist} km · {sectorName(p.sector)} · {p.qty} {p.unit}{p.price ? ` · ${fmtAZN(p.price)}` : ''}{p.until_date ? ` · ${fmtDate(p.until_date)}-dək` : ''}</p></div>
              {p.user_id === myId ? <Button size="sm" variant="ghost" onClick={() => close(p.id)}>Bağla</Button> : <Button size="sm" variant="secondary" disabled={p.deals > 0} onClick={() => deal(p)}>{p.kind === 'offer' ? 'İstifadə etmək istəyirəm' : 'Təklif et'}</Button>}
            </div>
          ))}
        </div>
      </Card>
      <Modal open={!!post} onClose={() => setPost(null)} title="Yeni elan" footer={<><Button variant="ghost" onClick={() => setPost(null)}>Ləğv et</Button><Button onClick={create}>Dərc et</Button></>}>
        {post && (
          <div className="grid gap-4">
            <Field label="Növ"><Select value={post.kind} onChange={(e) => setPost({ ...post, kind: e.target.value })}><option value="offer">Boş gücüm var</option><option value="request">Əlavə gücə ehtiyacım var</option></Select></Field>
            <Field label="Başlıq"><Input value={post.title} onChange={(e) => setPost({ ...post, title: e.target.value })} placeholder="Məs., Gündə 10 dəst boş şirniyyat gücü" /></Field>
            <div className="grid grid-cols-3 gap-3">
              <Field label="Miqdar"><Input type="number" min={1} value={post.qty} onChange={(e) => setPost({ ...post, qty: e.target.value })} /></Field>
              <Field label="Vahid"><Input value={post.unit} onChange={(e) => setPost({ ...post, unit: e.target.value })} /></Field>
              <Field label="Qiymət (₼)"><Input type="number" min={0} value={post.price} onChange={(e) => setPost({ ...post, price: e.target.value })} /></Field>
            </div>
            <Field label="Etibarlıdır (tarixədək)"><Input type="date" value={post.until_date ?? ''} onChange={(e) => setPost({ ...post, until_date: e.target.value })} /></Field>
          </div>
        )}
      </Modal>
    </div>
  );
}
