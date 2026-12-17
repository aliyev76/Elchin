'use client';
import { useEffect, useState } from 'react';
import { Wallet, Plus, Download, Trash2, Search, TrendingUp, TrendingDown, HandCoins, CheckCircle2 } from 'lucide-react';
import { api, useApi } from '@/components/api';
import { Badge, Button, Card, Empty, Field, Input, Modal, PageHeader, Select, Spinner, Stat, Table, Tabs, Textarea, useToast } from '@/components/ui';
import { IncomeExpenseChart, Donut, PIE_COLORS } from '@/components/charts';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, fmtAZN, fmtDate } from '@/lib/constants';

const TYPE_LABEL: Record<string, { l: string; tone: any }> = { income: { l: 'Gəlir', tone: 'green' }, expense: { l: 'Xərc', tone: 'amber' }, debt_given: { l: 'Verilən borc', tone: 'violet' }, debt_taken: { l: 'Alınan borc', tone: 'red' } };
const thisMonth = () => new Date().toISOString().slice(0, 7);

export default function FinancePage() {
  const toast = useToast();
  const [month, setMonth] = useState(thisMonth());
  const [type, setType] = useState<'all' | 'income' | 'expense' | 'debt'>('all');
  const [q, setQ] = useState('');
  const [dq, setDq] = useState('');
  useEffect(() => { const t = setTimeout(() => setDq(q), 300); return () => clearTimeout(t); }, [q]);
  const { data: sum, reload: rs } = useApi<any>(`/finance/summary?month=${month}`);
  const listParams = new URLSearchParams({ month, ...(type === 'income' || type === 'expense' ? { type } : {}), ...(dq ? { q: dq } : {}) });
  const { data: list, loading, reload: rl } = useApi<any>(`/finance/transactions?${listParams}`);
  const [open, setOpen] = useState(false);
  const today = new Date().toISOString().slice(0, 10);
  const blank = { type: 'income', category: 'Satış', amount: '', qty: '', unit: 'kq', item: '', counterparty: '', tx_date: today, due_date: '', description: '' };
  const [f, setF] = useState<any>(blank);
  const [saving, setSaving] = useState(false);
  const reload = () => { rs(); rl(); };
  const items = (list?.items ?? []).filter((t: any) => (type === 'debt' ? t.type.startsWith('debt') : true));

  const save = async () => {
    setSaving(true);
    try {
      await api('/finance/transactions', { body: { ...f, qty: f.qty || null, due_date: f.due_date || null } });
      toast('Əməliyyat əlavə edildi');
      setOpen(false); setF(blank); reload();
    } catch (e: any) { toast(e.message, 'error'); } finally { setSaving(false); }
  };
  const del = async (id: number) => {
    if (!confirm('Bu qeydi silmək istəyirsiniz?')) return;
    try { await api(`/finance/transactions/${id}`, { method: 'DELETE' }); toast('Silindi'); reload(); } catch (e: any) { toast(e.message, 'error'); }
  };
  const settle = async (id: number) => {
    await api(`/finance/transactions/${id}`, { method: 'PATCH', body: { settled: true } });
    toast('Borc bağlandı və uçota yazıldı'); reload();
  };
  const cats = f.type === 'income' || f.type === 'debt_given' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <div className="space-y-6">
      <PageHeader title="Maliyyə və mühasibatlıq" subtitle="Gəlir, xərc və borclarınızın uçotu — AI Mühasib" icon={<Wallet className="h-5 w-5" />}
        actions={<>
          <Input type="month" value={month} onChange={(e) => setMonth(e.target.value || thisMonth())} className="!w-auto" aria-label="Ay" />
          <Button variant="secondary" href={`/api/finance/report?month=${month}&format=csv`} icon={<Download className="h-4 w-4" />}>Excel (CSV)</Button>
          <Button onClick={() => setOpen(true)} icon={<Plus className="h-4 w-4" />}>Əməliyyat</Button>
        </>} />

      {!sum ? <Spinner /> : (
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
          <Stat label="Gəlir" value={fmtAZN(sum.income)} icon={<TrendingUp className="h-5 w-5" />} hint={`${sum.sales_count} əməliyyat`} />
          <Stat label="Xərc" value={fmtAZN(sum.expense)} icon={<TrendingDown className="h-5 w-5" />} tone="amber" />
          <Stat label="Xalis qazanc" value={fmtAZN(sum.profit)} icon={<Wallet className="h-5 w-5" />} tone={sum.profit >= 0 ? 'green' : 'red'} hint={sum.income ? `Marja ${Math.round((sum.profit / sum.income) * 100)}%` : undefined} />
          <Stat label="Açıq borclar" value={fmtAZN(sum.debts.reduce((s: number, d: any) => s + (d.type === 'debt_given' ? Number(d.amount) : -Number(d.amount)), 0))} icon={<HandCoins className="h-5 w-5" />} hint={`${sum.debts.length} açıq borc`} />
        </div>
      )}

      <div className="grid xl:grid-cols-[1.6fr_1fr] gap-6">
        <Card title="Son 6 ay">{sum ? <IncomeExpenseChart data={sum.series} /> : <Spinner />}</Card>
        <Card title="Xərclərin bölgüsü" subtitle={month}>
          {!sum ? <Spinner /> : !sum.by_category.length ? <Empty title="Bu ay xərc yoxdur" /> : (
            <>
              <Donut data={sum.by_category} nameKey="category" valueKey="total" height={180} />
              <div className="space-y-1.5 mt-3">{sum.by_category.map((c: any, i: number) => <div key={c.category} className="flex items-center gap-2 text-sm"><span className="h-2.5 w-2.5 rounded-full" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} /><span className="flex-1">{c.category}</span><b className="tabular-nums">{fmtAZN(c.total)}</b></div>)}</div>
            </>
          )}
        </Card>
      </div>

      {sum?.debts?.length > 0 && (
        <Card title="Açıq borclar" subtitle="Qaytarıldıqda “Bağla” düyməsini basın — gəlir/xərc kimi avtomatik yazılır">
          <div className="grid md:grid-cols-2 gap-3">
            {sum.debts.map((d: any) => (
              <div key={d.id} className="rounded-xl border border-line p-4 flex items-center gap-3">
                <Badge tone={TYPE_LABEL[d.type].tone}>{TYPE_LABEL[d.type].l}</Badge>
                <div className="flex-1 text-sm"><b>{d.counterparty ?? '—'}</b> · {fmtAZN(d.amount)}<p className="text-ink-muted text-xs">{d.description} · son tarix {fmtDate(d.due_date)}</p></div>
                <Button size="sm" variant="soft" icon={<CheckCircle2 className="h-4 w-4" />} onClick={() => settle(d.id)}>Bağla</Button>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Card pad={false}>
        <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between p-4 border-b border-line">
          <Tabs value={type} onChange={setType} items={[{ value: 'all', label: 'Hamısı' }, { value: 'income', label: 'Gəlir' }, { value: 'expense', label: 'Xərc' }, { value: 'debt', label: 'Borclar' }]} />
          <div className="relative md:w-72"><Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" /><Input className="pl-9 !h-10" placeholder="Axtar…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Əməliyyat axtarışı" /></div>
        </div>
        {loading ? <Spinner /> : !items.length ? <Empty icon={<Wallet />} title="Əməliyyat yoxdur" text="Satış və ya xərc əlavə edin, ya da AI köməkçiyə danışın." action={<Button size="sm" onClick={() => setOpen(true)}>Əlavə et</Button>} /> : (
          <Table>
            <thead><tr><th>Tarix</th><th>Növ</th><th>Kateqoriya</th><th>Təsvir</th><th className="text-right">Məbləğ</th><th>Mənbə</th><th /></tr></thead>
            <tbody>
              {items.map((t: any) => (
                <tr key={t.id} className="hover:bg-brand-50/40">
                  <td className="whitespace-nowrap">{fmtDate(t.tx_date)}</td>
                  <td><Badge tone={TYPE_LABEL[t.type].tone}>{TYPE_LABEL[t.type].l}</Badge></td>
                  <td>{t.category}</td>
                  <td className="max-w-[320px]"><p className="truncate">{t.item ? `${t.item}${t.qty ? ` · ${Number(t.qty)} ${t.unit}` : ''}` : t.description}</p>{t.counterparty && <p className="text-xs text-ink-muted">{t.counterparty}</p>}</td>
                  <td className={`text-right font-semibold tabular-nums whitespace-nowrap ${t.type === 'income' ? 'text-emerald-700' : ''}`}>{t.type === 'expense' ? '−' : '+'}{fmtAZN(t.amount, 2)}</td>
                  <td><span className="text-xs text-ink-muted">{t.source === 'ai' ? 'AI köməkçi' : t.source === 'payment' ? 'Platforma ödənişi' : 'Əl ilə'}</span></td>
                  <td>{t.source !== 'payment' && <button onClick={() => del(t.id)} className="p-1.5 text-ink-muted hover:text-red-600" aria-label="Sil"><Trash2 className="h-4 w-4" /></button>}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title="Yeni əməliyyat" footer={<><Button variant="ghost" onClick={() => setOpen(false)}>Ləğv et</Button><Button onClick={save} loading={saving}>Yadda saxla</Button></>}>
        <div className="grid gap-4">
          <Tabs value={f.type} onChange={(v) => setF({ ...f, type: v, category: v === 'income' || v === 'debt_given' ? 'Satış' : 'Xammal' })} items={[{ value: 'income', label: 'Gəlir' }, { value: 'expense', label: 'Xərc' }, { value: 'debt_given', label: 'Borc verdim' }, { value: 'debt_taken', label: 'Borc aldım' }]} />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Məbləğ (₼)"><Input type="number" min={0} step="0.01" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} autoFocus /></Field>
            <Field label="Kateqoriya"><Select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{cats.map((c) => <option key={c}>{c}</option>)}</Select></Field>
          </div>
          <div className="grid grid-cols-[1fr_90px_90px] gap-3">
            <Field label="Məhsul / xammal"><Input value={f.item} onChange={(e) => setF({ ...f, item: e.target.value })} placeholder="Məs., bal" /></Field>
            <Field label="Miqdar"><Input type="number" min={0} value={f.qty} onChange={(e) => setF({ ...f, qty: e.target.value })} /></Field>
            <Field label="Vahid"><Select value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })}>{['kq', 'ədəd', 'dəst', 'litr', 'metr', 'qutu'].map((u) => <option key={u}>{u}</option>)}</Select></Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Tərəf-müqabil"><Input value={f.counterparty} onChange={(e) => setF({ ...f, counterparty: e.target.value })} placeholder="Müştəri / təchizatçı" /></Field>
            <Field label="Tarix"><Input type="date" value={f.tx_date} onChange={(e) => setF({ ...f, tx_date: e.target.value })} /></Field>
          </div>
          {f.type.startsWith('debt') && <Field label="Qaytarılma tarixi"><Input type="date" value={f.due_date} onChange={(e) => setF({ ...f, due_date: e.target.value })} /></Field>}
          <Field label="Qeyd"><Textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} className="min-h-[70px]" /></Field>
          <p className="text-xs text-ink-muted">Xammal alışı anbardakı eyni adlı məhsula avtomatik əlavə olunur.</p>
        </div>
      </Modal>
    </div>
  );
}
