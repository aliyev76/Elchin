'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { PlusCircle, Plus, Trash2, Layers, Gavel, Sparkles, Wand2 } from 'lucide-react';
import { api, useApi } from '@/components/api';
import { Button, Card, Field, Input, PageHeader, Select, Textarea, useToast, cx } from '@/components/ui';
import { SECTORS, fmtAZN } from '@/lib/constants';

type Item = { name: string; category: string; qty: string; unit: string; target_price: string };
const plusDays = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };

export default function NewOrder() {
  const router = useRouter();
  const toast = useToast();
  const { data: meta } = useApi<any>('/meta');
  const [type, setType] = useState<'collective' | 'open'>('collective');
  const [f, setF] = useState({ title: '', description: '', deadline: plusDays(21), delivery_region_id: '', budget: '', max_executors: 5, min_rating: 0, require_verified: true, advance_pct: 0, quality_requirements: '' });
  const [items, setItems] = useState<Item[]>([{ name: '', category: 'sirniyyat', qty: '', unit: 'ədəd', target_price: '' }]);
  const [saving, setSaving] = useState(false);
  const est = items.reduce((s, i) => s + Number(i.qty || 0) * Number(i.target_price || 0), 0);
  const template = () => {
    setType('collective');
    setF({ ...f, title: 'Novruz bayramı üçün 1000 hədiyyəlik şirniyyat dəsti', description: 'Əməkdaşlar və tərəfdaşlar üçün 0,5 kq-lıq hədiyyə dəstləri. Vahid qablaşdırma.', deadline: plusDays(20), delivery_region_id: String(meta?.regions?.find((r: any) => r.code === 'BA')?.id ?? ''), budget: '5600', quality_requirements: 'Çəki ±3%, istehsal tarixi etiketdə, vahid qablaşdırma' });
    setItems([{ name: 'Bayram şirniyyat dəsti (0,5 kq)', category: 'sirniyyat', qty: '1000', unit: 'dəst', target_price: '5.4' }]);
  };
  const save = async () => {
    setSaving(true);
    try {
      const r = await api('/orders', { body: { ...f, type, delivery_region_id: Number(f.delivery_region_id), budget: f.budget || null, items: items.map((i) => ({ ...i, qty: Number(i.qty), target_price: i.target_price ? Number(i.target_price) : null })) } });
      toast(type === 'collective' ? 'Sifariş yaradıldı — indi AI ilə bölüşdürün' : 'Tender dərc olundu, uyğun sahibkarlara bildiriş göndərildi');
      router.push(`/panel/sifaris/${r.id}`);
    } catch (e: any) { toast(e.message, 'error'); setSaving(false); }
  };
  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader title="Yeni sifariş" subtitle="Böyük sifarişləri AI bir neçə sahibkar arasında bölüşdürür" icon={<PlusCircle className="h-5 w-5" />} actions={<Button variant="secondary" onClick={template} icon={<Wand2 className="h-4 w-4" />}>Nümunə ilə doldur</Button>} />
      <div className="grid sm:grid-cols-2 gap-3">
        {([['collective', Layers, 'Kollektiv sifariş (AI)', 'AI icraçıları güc, qiymət, reytinq və məsafəyə görə seçib həcmi bölür'], ['open', Gavel, 'Açıq tender', 'Sahibkarlar təklif verir, siz ən uyğununu seçirsiniz']] as const).map(([v, I, t, d]) => (
          <button key={v} onClick={() => setType(v)} className={cx('rounded-2xl border-2 p-5 text-left transition bg-white', type === v ? 'border-brand bg-brand-50' : 'border-line hover:border-brand/40')}>
            <I className="h-6 w-6 text-brand" /><p className="font-semibold mt-2">{t}</p><p className="text-sm text-ink-muted mt-0.5">{d}</p>
          </button>
        ))}
      </div>
      <Card title="Əsas məlumatlar">
        <div className="grid gap-4">
          <Field label="Başlıq"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Məs., Korporativ tədbir üçün 500 suvenir" /></Field>
          <Field label="Təsvir"><Textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
          <div className="grid sm:grid-cols-3 gap-4">
            <Field label="Son tarix"><Input type="date" min={plusDays(1)} value={f.deadline} onChange={(e) => setF({ ...f, deadline: e.target.value })} /></Field>
            <Field label="Çatdırılma rayonu"><Select value={f.delivery_region_id} onChange={(e) => setF({ ...f, delivery_region_id: e.target.value })}><option value="">Seçin</option>{(meta?.regions ?? []).map((r: any) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select></Field>
            <Field label="Büdcə (₼, istəyə bağlı)"><Input type="number" min={0} value={f.budget} onChange={(e) => setF({ ...f, budget: e.target.value })} /></Field>
          </div>
        </div>
      </Card>
      <Card title="Sifarişin tərkibi" subtitle="Hər maddə ayrıca icraçılara bölünə bilər (məs., şirniyyat, bal, qutu, çatdırılma)">
        <div className="space-y-3">
          {items.map((it, i) => (
            <div key={i} className="grid grid-cols-2 md:grid-cols-[1.6fr_1.2fr_90px_90px_100px_auto] gap-2 items-end">
              <Field label={i === 0 ? 'Maddə' : ' '} className="col-span-2 md:col-span-1"><Input value={it.name} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} placeholder="Məs., Kiçik bal qabı" /></Field>
              <Field label={i === 0 ? 'Kateqoriya' : ' '}><Select value={it.category} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, category: e.target.value } : x)))}>{SECTORS.map((s) => <option key={s.key} value={s.key}>{s.name}</option>)}</Select></Field>
              <Field label={i === 0 ? 'Miqdar' : ' '}><Input type="number" min={1} value={it.qty} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, qty: e.target.value } : x)))} /></Field>
              <Field label={i === 0 ? 'Vahid' : ' '}><Select value={it.unit} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, unit: e.target.value } : x)))}>{['ədəd', 'dəst', 'kq', 'qutu', 'saat', 'tədbir', 'litr'].map((u) => <option key={u}>{u}</option>)}</Select></Field>
              <Field label={i === 0 ? 'Hədəf qiymət' : ' '}><Input type="number" step="0.01" min={0} value={it.target_price} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, target_price: e.target.value } : x)))} placeholder="₼" /></Field>
              <button onClick={() => setItems(items.filter((_, j) => j !== i))} disabled={items.length === 1} className="h-11 px-2 text-ink-muted hover:text-red-600 disabled:opacity-30" aria-label="Sil"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
          <div className="flex justify-between items-center pt-1">
            <Button size="sm" variant="ghost" icon={<Plus className="h-4 w-4" />} onClick={() => setItems([...items, { name: '', category: 'qablasdirma', qty: items[0]?.qty ?? '', unit: 'ədəd', target_price: '' }])}>Maddə əlavə et</Button>
            {est > 0 && <span className="text-sm text-ink-muted">Hədəf qiymətlərlə təxmini dəyər: <b className="text-ink">{fmtAZN(est)}</b></span>}
          </div>
        </div>
      </Card>
      <Card title="İcraçılara tələblər">
        <div className="grid sm:grid-cols-3 gap-4">
          {type === 'collective' && <Field label={`Maksimum icraçı sayı (hər maddə): ${f.max_executors}`}><input type="range" min={1} max={10} value={f.max_executors} onChange={(e) => setF({ ...f, max_executors: Number(e.target.value) })} className="w-full accent-brand mt-3" /></Field>}
          <Field label="Minimum reytinq"><Select value={f.min_rating} onChange={(e) => setF({ ...f, min_rating: Number(e.target.value) })}>{[0, 3.5, 4, 4.5].map((r) => <option key={r} value={r}>{r === 0 ? 'Fərqi yoxdur' : `${r}+`}</option>)}</Select></Field>
          <Field label="Avans (%)"><Select value={f.advance_pct} onChange={(e) => setF({ ...f, advance_pct: Number(e.target.value) })}>{[0, 20, 30, 50].map((r) => <option key={r} value={r}>{r}%</option>)}</Select></Field>
        </div>
        <label className="flex items-center gap-3 mt-4 text-sm cursor-pointer"><input type="checkbox" checked={f.require_verified} onChange={(e) => setF({ ...f, require_verified: e.target.checked })} className="h-4 w-4 accent-brand" />Yalnız təsdiqlənmiş sahibkarlar</label>
        <Field label="Keyfiyyət tələbləri" className="mt-4"><Textarea value={f.quality_requirements} onChange={(e) => setF({ ...f, quality_requirements: e.target.value })} placeholder="Ölçü, çəki dözümü, qablaşdırma, sertifikatlar…" className="min-h-[70px]" /></Field>
      </Card>
      <div className="flex justify-end gap-3">
        <Button variant="ghost" href="/panel/sifarislerim">Ləğv et</Button>
        <Button onClick={save} loading={saving} icon={type === 'collective' ? <Sparkles className="h-4 w-4" /> : <Gavel className="h-4 w-4" />}>{type === 'collective' ? 'Yarat və AI ilə bölüşdür' : 'Tenderi dərc et'}</Button>
      </div>
    </div>
  );
}
