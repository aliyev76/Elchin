'use client';
import { use, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BadgeCheck, MapPin, Clock, Package, ShieldCheck, ArrowLeft, Truck } from 'lucide-react';
import { api, useApi } from '@/components/api';
import { Button, Card, Field, Input, Select, Spinner, Stars, Textarea, ErrorBox, Callout } from '@/components/ui';
import { SectorIcon } from '@/components/ProductCard';
import { fmtAZN, sectorName, COMMISSION_RATE } from '@/lib/constants';

export default function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { data, loading, error } = useApi<any>(`/products/${id}`);
  const { data: me } = useApi<any>('/auth/me');
  const { data: meta } = useApi<any>('/meta');
  const [qty, setQty] = useState('');
  const d = new Date(); d.setDate(d.getDate() + 10);
  const [deadline, setDeadline] = useState(d.toISOString().slice(0, 10));
  const [region, setRegion] = useState('');
  const [note, setNote] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  if (loading) return <Spinner />;
  if (error || !data) return <div className="container-x py-10"><ErrorBox error={error ?? 'Tapılmadı'} /></div>;
  const p = data.product;
  const q = Number(qty || p.min_order);
  const total = q * Number(p.price);
  const order = async () => {
    setErr(null); setSending(true);
    try {
      const r = await api('/orders', { body: { type: 'direct', product_id: p.id, qty: q, deadline, delivery_region_id: Number(region || me?.user?.region_id), title: `${p.name} — ${q} ${p.unit}`, description: note } });
      router.push(`/panel/sifaris/${r.id}`);
    } catch (e: any) { setErr(e.message); setSending(false); }
  };
  return (
    <div className="container-x py-8">
      <Link href="/market" className="inline-flex items-center gap-1 text-sm text-ink-muted hover:text-brand"><ArrowLeft className="h-4 w-4" />Kataloqa qayıt</Link>
      <div className="grid lg:grid-cols-[1.4fr_1fr] gap-6 mt-4">
        <div className="space-y-6">
          <div className="card overflow-hidden">
            <div className="h-56 bg-gradient-to-br from-brand-50 to-brand-100 grid place-items-center text-brand"><SectorIcon sector={p.category} className="h-20 w-20 opacity-80" /></div>
            <div className="p-6">
              <p className="text-sm text-ink-muted">{sectorName(p.category)}</p>
              <h1 className="text-2xl font-bold mt-1">{p.name}</h1>
              <p className="text-ink-soft mt-3 leading-relaxed">{p.description}</p>
              <div className="grid sm:grid-cols-3 gap-3 mt-5 text-sm">
                <div className="rounded-xl bg-brand-50 p-3"><Package className="h-4 w-4 text-brand" /><p className="text-ink-muted mt-1">Minimum sifariş</p><p className="font-semibold">{p.min_order} {p.unit}</p></div>
                <div className="rounded-xl bg-brand-50 p-3"><Clock className="h-4 w-4 text-brand" /><p className="text-ink-muted mt-1">Hazırlanma</p><p className="font-semibold">{p.lead_days} gün</p></div>
                <div className="rounded-xl bg-brand-50 p-3"><Truck className="h-4 w-4 text-brand" /><p className="text-ink-muted mt-1">Çatdırılma</p><p className="font-semibold">{p.delivery}</p></div>
              </div>
            </div>
          </div>
          <Card title="Satıcı">
            <Link href={`/profil/${p.owner_id}`} className="flex items-center gap-4 group">
              <span className="grid h-12 w-12 place-items-center rounded-full bg-brand text-white font-bold">{p.owner_name[0]}</span>
              <div className="flex-1">
                <p className="font-semibold flex items-center gap-1 group-hover:text-brand">{p.owner_name}{p.verification_status === 'verified' && <BadgeCheck className="h-4 w-4 text-brand" />}</p>
                <p className="text-sm text-ink-muted flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{p.region} · Vaxtında icra {Math.round(Number(p.on_time_rate) * 100)}%</p>
              </div>
              <div className="text-right"><Stars value={Number(p.rating_avg)} size={16} /><p className="text-xs text-ink-muted">{Number(p.rating_avg).toFixed(1)} · {p.rating_count} rəy</p></div>
            </Link>
          </Card>
          {data.similar.length > 0 && (
            <Card title="Bazar müqayisəsi" subtitle="Eyni məhsulu təklif edən digər satıcılar">
              <div className="divide-y divide-line">
                {data.similar.map((s: any) => <Link key={s.id} href={`/market/${s.id}`} className="flex justify-between py-2.5 text-sm hover:text-brand"><span>{s.owner_name} · {s.region}</span><span className="font-semibold">{fmtAZN(s.price, 2)} / {s.unit}</span></Link>)}
              </div>
            </Card>
          )}
        </div>
        <div className="card p-6 h-fit lg:sticky lg:top-24">
          <p className="text-3xl font-extrabold">{fmtAZN(p.price, 2)} <span className="text-base font-medium text-ink-muted">/ {p.unit}</span></p>
          {p.wholesale_price && <p className="text-sm text-ink-muted mt-1">Topdan: {fmtAZN(p.wholesale_price, 2)}</p>}
          {!me?.user ? (
            <div className="mt-6"><Callout>Sifariş vermək üçün daxil olun və ya qeydiyyatdan keçin.</Callout><Button href="/giris" className="w-full mt-4">Daxil ol</Button></div>
          ) : me.user.id === p.owner_id ? (
            <Callout tone="amber">Bu sizin məhsulunuzdur.</Callout>
          ) : (
            <div className="grid gap-4 mt-6">
              <Field label={`Miqdar (${p.unit})`} hint={`Minimum ${p.min_order} ${p.unit}`}><Input type="number" min={p.min_order} value={qty} placeholder={String(p.min_order)} onChange={(e) => setQty(e.target.value)} /></Field>
              <Field label="Son tarix"><Input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} /></Field>
              <Field label="Çatdırılma rayonu"><Select value={region || me.user.region_id || ''} onChange={(e) => setRegion(e.target.value)}>{(meta?.regions ?? []).map((r: any) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select></Field>
              <Field label="Qeyd"><Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Qablaşdırma, çatdırılma vaxtı…" /></Field>
              <div className="rounded-xl bg-brand-50 p-4 text-sm space-y-1">
                <div className="flex justify-between"><span>{q} × {fmtAZN(p.price, 2)}</span><b>{fmtAZN(total, 2)}</b></div>
                <div className="flex justify-between text-ink-muted"><span>Xidmət haqqı satıcıdan tutulur ({COMMISSION_RATE * 100}%)</span><span>0 ₼</span></div>
              </div>
              {err && <p className="text-sm text-red-600">{err}</p>}
              <Button onClick={order} loading={sending} icon={<ShieldCheck className="h-4 w-4" />}>Sifariş ver</Button>
              <p className="text-xs text-ink-muted">Satıcı təsdiqlədikdən sonra elektron müqavilə yaradılır; ödəniş keyfiyyət yoxlamasına qədər təhlükəsiz hesabda saxlanılır.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
