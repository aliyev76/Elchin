'use client';
import { useState } from 'react';
import { Star, MessageSquare, Flag, Clock, Send } from 'lucide-react';
import { api, useApi } from '@/components/api';
import { Badge, Button, Card, Empty, Field, Modal, PageHeader, Spinner, Stars, Tabs, Textarea, useToast } from '@/components/ui';
import { fmtDate } from '@/lib/constants';

const CRIT: Record<string, Record<string, string>> = {
  customer_to_executor: { keyfiyyet: 'Keyfiyyət', vaxt: 'Vaxtında icra', unsiyyet: 'Ünsiyyət', deyer: 'Qiymətin dəyərə uyğunluğu' },
  executor_to_customer: { odenis: 'Ödəniş intizamı', aydinliq: 'Tələblərin aydınlığı', unsiyyet: 'Ünsiyyət' },
};

export default function Reviews() {
  const toast = useToast();
  const { data, loading, reload } = useApi<any>('/reviews');
  const [tab, setTab] = useState<'received' | 'given'>('received');
  const [form, setForm] = useState<any>(null);
  const [reply, setReply] = useState<any>(null);
  if (loading || !data) return <Spinner />;
  const submit = async () => {
    try {
      const r = await api('/reviews', { body: { order_id: form.order_id, to_user: form.to_user, scores: form.scores, comment: form.comment } });
      toast(r.published ? 'Rəylər dərc olundu' : 'Rəyiniz qeydə alındı — qarşı tərəf yazdıqdan sonra dərc olunacaq'); setForm(null); reload();
    } catch (e: any) { toast(e.message, 'error'); }
  };
  const sendReply = async () => { await api(`/reviews/${reply.id}`, { method: 'PATCH', body: { reply: reply.text } }); toast('Cavab əlavə edildi'); setReply(null); reload(); };
  const report = async (id: number) => { const reason = prompt('Şikayətin səbəbi:'); if (!reason) return; await api(`/reviews/${id}`, { method: 'PATCH', body: { report: true, report_reason: reason } }); toast('Şikayət moderatora göndərildi'); };
  const list = tab === 'received' ? data.received : data.given;
  return (
    <div className="space-y-6">
      <PageHeader title="Qarşılıqlı reytinq və rəylər" subtitle="Rəylər yalnız platformada tamamlanmış sifarişlər üzrə yazılır və hər iki tərəf yazdıqdan sonra eyni anda dərc olunur" icon={<Star className="h-5 w-5" />} />
      <div className="grid md:grid-cols-[260px_1fr] gap-6">
        <div className="card p-6 text-center h-fit">
          <p className="text-5xl font-extrabold">{Number(data.rating?.rating_avg ?? 0).toFixed(1)}</p>
          <Stars value={Number(data.rating?.rating_avg ?? 0)} size={22} />
          <p className="text-sm text-ink-muted mt-1">{data.rating?.rating_count ?? 0} rəsmi rəy</p>
        </div>
        <Card title="Yazılmalı rəylər" subtitle="Sifariş tamamlandıqdan sonra 14 gün ərzində">
          {!data.pending.length ? <p className="text-sm text-ink-muted">Gözləyən rəy yoxdur.</p> : data.pending.map((p: any) => (
            <div key={`${p.order_id}-${p.to_user}`} className="flex flex-wrap items-center gap-3 py-3 border-b border-line last:border-0">
              <Clock className="h-4 w-4 text-amber-500" />
              <span className="flex-1 text-sm"><b>{p.to_name}</b> · {p.title}</span>
              <Button size="sm" onClick={() => setForm({ ...p, scores: Object.fromEntries(Object.keys(CRIT[p.direction]).map((k) => [k, 5])), comment: '' })}>Qiymətləndir</Button>
            </div>
          ))}
        </Card>
      </div>
      <Tabs value={tab} onChange={setTab} items={[{ value: 'received', label: 'Haqqımda', count: data.received.length }, { value: 'given', label: 'Yazdıqlarım', count: data.given.length }]} />
      <Card pad={false}>
        {!list.length ? <Empty icon={<MessageSquare />} title="Rəy yoxdur" /> : list.map((r: any) => (
          <div key={r.id} className="p-5 border-b border-line last:border-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold">{tab === 'received' ? r.from_name : r.to_name} <span className="text-sm font-normal text-ink-muted">· {r.order_title}</span></p>
              <div className="flex items-center gap-2">{!r.published && <Badge tone="amber">Dərc gözləyir</Badge>}{r.rating !== null && <Stars value={Number(r.rating)} size={16} />}</div>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted mt-1.5">{Object.entries(r.scores).map(([k, v]) => <span key={k}>{CRIT[r.direction][k] ?? k}: {String(v)}/5</span>)}</div>
            {(r.published || tab === 'given') && r.comment && <p className="text-ink-soft mt-2">{r.comment}</p>}
            {!r.published && tab === 'received' && <p className="text-sm text-ink-muted mt-2 italic">Məzmun siz də qiymətləndirdikdən sonra görünəcək.</p>}
            {r.reply && <p className="text-sm mt-2 pl-3 border-l-2 border-brand-200 text-ink-muted">Cavab: {r.reply}</p>}
            <div className="flex items-center gap-3 mt-2 text-xs text-ink-muted">
              <span>{fmtDate(r.created_at)}</span>
              {tab === 'received' && r.published && !r.reply && <button className="link" onClick={() => setReply({ id: r.id, text: '' })}>Cavab yaz</button>}
              {tab === 'received' && r.published && <button className="flex items-center gap-1 hover:text-red-600" onClick={() => report(r.id)}><Flag className="h-3 w-3" />Şikayət et</button>}
            </div>
          </div>
        ))}
      </Card>
      <Modal open={!!form} onClose={() => setForm(null)} title={`Rəy: ${form?.to_name ?? ''}`} footer={<><Button variant="ghost" onClick={() => setForm(null)}>Ləğv et</Button><Button onClick={submit} icon={<Send className="h-4 w-4" />}>Göndər</Button></>}>
        {form && (
          <div className="grid gap-4">
            {Object.entries(CRIT[form.direction]).map(([k, l]) => <div key={k} className="flex items-center justify-between"><span className="text-sm font-medium">{l}</span><Stars value={form.scores[k]} onChange={(v) => setForm({ ...form, scores: { ...form.scores, [k]: v } })} size={24} /></div>)}
            <Field label="Rəy"><Textarea value={form.comment} onChange={(e) => setForm({ ...form, comment: e.target.value })} /></Field>
          </div>
        )}
      </Modal>
      <Modal open={!!reply} onClose={() => setReply(null)} title="Rəyə cavab" footer={<><Button variant="ghost" onClick={() => setReply(null)}>Ləğv et</Button><Button onClick={sendReply}>Göndər</Button></>}>
        {reply && <Textarea value={reply.text} onChange={(e) => setReply({ ...reply, text: e.target.value })} />}
      </Modal>
    </div>
  );
}
