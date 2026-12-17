'use client';
import { useState } from 'react';
import { BarChart3, Printer, Download } from 'lucide-react';
import { useApi } from '@/components/api';
import { Button, Card, Input, PageHeader, Spinner, Table } from '@/components/ui';
import { IncomeExpenseChart } from '@/components/charts';
import { fmtAZN, fmtDate } from '@/lib/constants';

export default function Reports() {
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const { data, loading } = useApi<any>(`/finance/report?month=${month}`);
  const { data: me } = useApi<any>('/profile');
  const s = data?.summary;
  return (
    <div className="space-y-6">
      <div className="no-print"><PageHeader title="Hesabatlar" subtitle="Aylıq gəlir-xərc hesabatı — bank, mikrokredit və ya qurumlar üçün" icon={<BarChart3 className="h-5 w-5" />}
        actions={<><Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="!w-auto" aria-label="Ay" /><Button variant="secondary" href={`/api/finance/report?month=${month}&format=csv`} icon={<Download className="h-4 w-4" />}>Excel (CSV)</Button><Button icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>PDF / çap</Button></>} /></div>
      {loading || !data ? <Spinner /> : (
        <div className="card print-area p-8 space-y-6">
          <div className="flex justify-between items-start border-b border-line pb-5">
            <div><p className="text-sm text-brand font-semibold">HASHTAG AI · MALİYYƏ HESABATI</p><h2 className="text-2xl font-bold mt-1">{me?.profile?.full_name}</h2><p className="text-sm text-ink-muted">VÖEN: {me?.profile?.voen ?? '—'} · {me?.profile?.region_name}</p></div>
            <div className="text-right text-sm"><p className="text-ink-muted">Hesabat dövrü</p><p className="font-semibold text-lg">{month}</p><p className="text-ink-muted">Hazırlanıb: {fmtDate(new Date())}</p></div>
          </div>
          <div className="grid grid-cols-3 gap-4 text-center">
            <div className="rounded-xl bg-brand-50 p-4"><p className="text-sm text-ink-muted">Gəlir</p><p className="text-2xl font-bold">{fmtAZN(s.income, 2)}</p></div>
            <div className="rounded-xl bg-brand-50 p-4"><p className="text-sm text-ink-muted">Xərc</p><p className="text-2xl font-bold">{fmtAZN(s.expense, 2)}</p></div>
            <div className="rounded-xl bg-brand text-white p-4"><p className="text-sm text-white/80">Xalis qazanc</p><p className="text-2xl font-bold">{fmtAZN(s.profit, 2)}</p></div>
          </div>
          <div><p className="font-semibold mb-2">Son 6 ayın dinamikası</p><IncomeExpenseChart data={s.series} height={220} /></div>
          <div className="grid md:grid-cols-2 gap-6">
            <div><p className="font-semibold mb-2">Xərclər kateqoriyalar üzrə</p><Table><tbody>{s.by_category.map((c: any) => <tr key={c.category}><td>{c.category}</td><td className="text-right font-semibold">{fmtAZN(c.total, 2)}</td></tr>)}</tbody></Table></div>
            <div><p className="font-semibold mb-2">Aylar üzrə</p><Table><thead><tr><th>Ay</th><th className="text-right">Gəlir</th><th className="text-right">Qazanc</th></tr></thead><tbody>{s.series.map((m: any) => <tr key={m.month}><td>{m.month}</td><td className="text-right">{fmtAZN(m.income)}</td><td className="text-right font-semibold">{fmtAZN(m.profit)}</td></tr>)}</tbody></Table></div>
          </div>
          <div><p className="font-semibold mb-2">Əməliyyatlar ({data.rows.length})</p>
            <Table><thead><tr><th>Tarix</th><th>Növ</th><th>Kateqoriya</th><th>Məhsul / qeyd</th><th className="text-right">Məbləğ</th></tr></thead>
              <tbody>{data.rows.map((r: any, i: number) => <tr key={i}><td className="whitespace-nowrap">{fmtDate(r.tarix)}</td><td>{r.nov}</td><td>{r.kateqoriya}</td><td>{r.mehsul ? `${r.mehsul}${r.miqdar ? ` · ${Number(r.miqdar)} ${r.vahid}` : ''}` : r.qeyd}</td><td className="text-right">{fmtAZN(r.mebleg, 2)}</td></tr>)}</tbody></Table>
          </div>
          <p className="text-xs text-ink-muted border-t border-line pt-4">Hesabat Hashtag AI platformasında istifadəçinin qeydləri və platforma ödənişləri əsasında avtomatik hazırlanıb.</p>
        </div>
      )}
    </div>
  );
}
