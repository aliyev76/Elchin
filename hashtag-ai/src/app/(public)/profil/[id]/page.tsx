'use client';
import { use } from 'react';
import { BadgeCheck, MapPin, CheckCircle2, Clock, Factory } from 'lucide-react';
import { useApi } from '@/components/api';
import { Card, Spinner, Stars, ErrorBox, Empty } from '@/components/ui';
import ProductCard from '@/components/ProductCard';
import { fmtDate, sectorName } from '@/lib/constants';

export default function PublicProfile({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data, loading, error } = useApi<any>(`/users/${id}`);
  if (loading) return <Spinner />;
  if (error || !data) return <div className="container-x py-10"><ErrorBox error={error ?? 'Tapılmadı'} /></div>;
  const p = data.profile;
  return (
    <div className="container-x py-10">
      <div className="card p-6 sm:p-8 flex flex-col sm:flex-row gap-6 items-start">
        <span className="grid h-20 w-20 place-items-center rounded-2xl bg-brand text-white text-3xl font-bold shrink-0">{p.full_name[0]}</span>
        <div className="flex-1">
          <h1 className="text-2xl font-bold flex items-center gap-2">{p.full_name}{p.verification_status === 'verified' && <BadgeCheck className="h-6 w-6 text-brand" aria-label="Təsdiqlənib" />}</h1>
          <p className="text-ink-muted mt-1 flex flex-wrap gap-x-4 gap-y-1"><span className="flex items-center gap-1"><MapPin className="h-4 w-4" />{p.region}</span>{p.sector && <span>{sectorName(p.sector)}</span>}<span>Üzv: {fmtDate(p.created_at)}</span></p>
          <div className="flex flex-wrap gap-6 mt-4 text-sm">
            <div><Stars value={Number(p.rating_avg)} /><p className="text-ink-muted">{Number(p.rating_avg).toFixed(1)} · {p.rating_count} rəy</p></div>
            <div className="flex items-center gap-2"><CheckCircle2 className="h-5 w-5 text-brand" /><span><b>{data.completed_orders}</b> tamamlanmış sifariş (platformada)</span></div>
            <div className="flex items-center gap-2"><Clock className="h-5 w-5 text-brand" /><span>Vaxtında icra <b>{Math.round(Number(p.on_time_rate) * 100)}%</b></span></div>
            {p.equipment && <div className="flex items-center gap-2"><Factory className="h-5 w-5 text-brand" />{p.equipment}</div>}
          </div>
        </div>
      </div>
      <h2 className="text-xl font-bold mt-10 mb-4">Məhsul və xidmətlər</h2>
      {data.products.length ? <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">{data.products.map((x: any) => <ProductCard key={x.id} p={{ ...x, owner_name: p.full_name, region: p.region, rating_avg: p.rating_avg, verification_status: p.verification_status }} />)}</div> : <Empty title="Məhsul yoxdur" />}
      <h2 className="text-xl font-bold mt-10 mb-4">Rəsmi rəylər</h2>
      <Card pad={false}>
        {data.reviews.length ? data.reviews.map((r: any, i: number) => (
          <div key={i} className="p-5 border-b border-line last:border-0">
            <div className="flex justify-between"><span className="font-semibold">{r.from_name}</span><Stars value={Number(r.rating)} size={15} /></div>
            <p className="text-ink-soft mt-1.5">{r.comment}</p>
            {r.reply && <p className="text-sm mt-2 pl-3 border-l-2 border-brand-200 text-ink-muted">Cavab: {r.reply}</p>}
            <p className="text-xs text-ink-muted mt-2">{fmtDate(r.created_at)} · Təsdiqlənmiş sifariş üzrə</p>
          </div>
        )) : <Empty title="Hələ rəy yoxdur" />}
      </Card>
    </div>
  );
}
