'use client';
import { useEffect, useState } from 'react';
import { Search, Store } from 'lucide-react';
import { useApi } from '@/components/api';
import { Empty, Input, Select, Spinner } from '@/components/ui';
import ProductCard from '@/components/ProductCard';
import { SECTORS } from '@/lib/constants';

export default function MarketPage() {
  const [q, setQ] = useState('');
  const [dq, setDq] = useState('');
  const [category, setCategory] = useState('');
  const [region, setRegion] = useState('');
  const [sort, setSort] = useState('rating');
  const [verified, setVerified] = useState(false);
  useEffect(() => { const t = setTimeout(() => setDq(q), 300); return () => clearTimeout(t); }, [q]);
  const params = new URLSearchParams({ sort, ...(dq ? { q: dq } : {}), ...(category ? { category } : {}), ...(region ? { region } : {}), ...(verified ? { verified: '1' } : {}) });
  const { data, loading } = useApi<any>(`/products?${params}`);
  const { data: meta } = useApi<any>('/meta');
  return (
    <div className="container-x py-10">
      <p className="text-sm font-semibold text-brand uppercase tracking-wider">Hashtag Market</p>
      <h1 className="text-3xl font-bold tracking-tight mt-1">Yerli istehsalçıların kataloqu</h1>
      <p className="text-ink-muted mt-2">Birbaşa sifariş verin — ödəniş iş qəbul olunana qədər təhlükəsiz hesabda saxlanılır.</p>
      <div className="card p-4 mt-6 grid gap-3 md:grid-cols-[1fr_200px_180px_170px_auto] items-center">
        <div className="relative"><Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" /><Input className="pl-9" placeholder="Məhsul və ya xidmət axtarın…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Axtarış" /></div>
        <Select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Kateqoriya"><option value="">Bütün kateqoriyalar</option>{SECTORS.map((s) => <option key={s.key} value={s.key}>{s.name}</option>)}</Select>
        <Select value={region} onChange={(e) => setRegion(e.target.value)} aria-label="Rayon"><option value="">Bütün rayonlar</option>{(meta?.regions ?? []).map((r: any) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select>
        <Select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sıralama"><option value="rating">Reytinqə görə</option><option value="price">Ucuzdan bahaya</option><option value="price_desc">Bahadan ucuza</option><option value="new">Ən yenilər</option></Select>
        <label className="flex items-center gap-2 text-sm whitespace-nowrap cursor-pointer"><input type="checkbox" checked={verified} onChange={(e) => setVerified(e.target.checked)} className="h-4 w-4 accent-brand" />Təsdiqlənmiş</label>
      </div>
      {loading ? <Spinner /> : !data?.items?.length ? <Empty icon={<Store />} title="Heç nə tapılmadı" text="Filtrləri dəyişib yenidən cəhd edin." /> : (
        <>
          <p className="text-sm text-ink-muted mt-5">{data.items.length} nəticə</p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-3">{data.items.map((p: any) => <ProductCard key={p.id} p={p} />)}</div>
        </>
      )}
    </div>
  );
}
