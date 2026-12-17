'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Package, Plus, Pencil, Trash2, Minus, AlertTriangle, Megaphone, Copy, Sparkles, Eye, EyeOff, Boxes } from 'lucide-react';
import { api, useApi } from '@/components/api';
import { Badge, Button, Card, Empty, Field, Input, Modal, PageHeader, Select, Spinner, Table, Tabs, Textarea, useToast } from '@/components/ui';
import { fmtAZN, fmtNum } from '@/lib/constants';

const UNITS = ['ədəd', 'kq', 'dəst', 'litr', 'metr', 'm²', 'saat', 'xidmət', 'tədbir', 'qutu'];

export default function CatalogPage() {
  const toast = useToast();
  const [tab, setTab] = useState<'products' | 'inventory' | 'marketing'>('products');
  const { data: prods, loading: lp, reload: rp } = useApi<any>('/products?mine=1');
  const { data: inv, loading: li, reload: ri } = useApi<any>('/inventory');
  const [edit, setEdit] = useState<any>(null);
  const [invNew, setInvNew] = useState<any>(null);
  const [mk, setMk] = useState({ product_id: '', channel: 'instagram', tone: 'isti' });
  const [mkText, setMkText] = useState('');
  const [mkBusy, setMkBusy] = useState(false);

  const saveProduct = async () => {
    try {
      if (edit.id) await api(`/products/${edit.id}`, { method: 'PATCH', body: edit });
      else await api('/products', { body: edit });
      toast('Məhsul yadda saxlanıldı'); setEdit(null); rp();
    } catch (e: any) { toast(e.message, 'error'); }
  };
  const toggle = async (p: any) => { await api(`/products/${p.id}`, { method: 'PATCH', body: { is_active: !p.is_active } }); rp(); };
  const delProduct = async (p: any) => { if (!confirm(`“${p.name}” silinsin?`)) return; await api(`/products/${p.id}`, { method: 'DELETE' }); toast('Silindi'); rp(); };
  const adjust = async (i: any, delta: number) => { await api(`/inventory/${i.id}`, { method: 'PATCH', body: { delta } }); ri(); };
  const setQty = async (i: any, qty: string) => { if (qty === '') return; await api(`/inventory/${i.id}`, { method: 'PATCH', body: { qty: Number(qty) } }); ri(); };
  const saveInv = async () => { try { await api('/inventory', { body: invNew }); toast('Anbara əlavə edildi'); setInvNew(null); ri(); } catch (e: any) { toast(e.message, 'error'); } };
  const delInv = async (i: any) => { if (!confirm(`${i.name} silinsin?`)) return; await api(`/inventory/${i.id}`, { method: 'DELETE' }); ri(); };
  const genMk = async () => {
    setMkBusy(true);
    try { const r = await api('/ai/marketing', { body: { ...mk, product_id: Number(mk.product_id || prods?.items?.[0]?.id) } }); setMkText(r.text); } catch (e: any) { toast(e.message, 'error'); } finally { setMkBusy(false); }
  };
  const lowCount = (inv?.items ?? []).filter((i: any) => i.low).length;

  return (
    <div className="space-y-6">
      <PageHeader title="Kataloq və anbar" subtitle="Məhsullarınız, xammal ehtiyatı və AI marketinq mətnləri" icon={<Package className="h-5 w-5" />}
        actions={tab === 'products' ? <Button icon={<Plus className="h-4 w-4" />} onClick={() => setEdit({ name: '', unit: 'ədəd', price: '', description: '', min_order: 1, lead_days: 3, monthly_capacity: 0 })}>Məhsul əlavə et</Button>
          : tab === 'inventory' ? <Button icon={<Plus className="h-4 w-4" />} onClick={() => setInvNew({ name: '', qty: '', unit: 'kq', min_qty: '', unit_cost: '' })}>Xammal əlavə et</Button> : null} />
      <Tabs value={tab} onChange={setTab} items={[{ value: 'products', label: 'Məhsullar', count: prods?.items?.length }, { value: 'inventory', label: <span className="inline-flex items-center gap-1">Anbar{lowCount > 0 && <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />}</span>, count: inv?.items?.length }, { value: 'marketing', label: 'AI Marketoloq' }]} />

      {tab === 'products' && (
        <Card pad={false}>
          {lp ? <Spinner /> : !prods?.items?.length ? <Empty icon={<Package />} title="Kataloq boşdur" text="Məhsul və xidmətlərinizi əlavə edin — Market və AI bölgüsündə görünəcək." /> : (
            <Table>
              <thead><tr><th>Məhsul</th><th className="text-right">Qiymət</th><th>Min. sifariş</th><th>Hazırlanma</th><th>Aylıq güc</th><th>Status</th><th /></tr></thead>
              <tbody>
                {prods.items.map((p: any) => (
                  <tr key={p.id} className={p.is_active ? '' : 'opacity-60'}>
                    <td><Link href={`/market/${p.id}`} className="font-medium hover:text-brand">{p.name}</Link><p className="text-xs text-ink-muted line-clamp-1 max-w-xs">{p.description}</p></td>
                    <td className="text-right font-semibold whitespace-nowrap">{fmtAZN(p.price, 2)} <span className="font-normal text-ink-muted">/ {p.unit}</span></td>
                    <td>{p.min_order} {p.unit}</td><td>{p.lead_days} gün</td><td>{fmtNum(p.monthly_capacity)} {p.unit}</td>
                    <td><Badge tone={p.is_active ? 'green' : 'gray'}>{p.is_active ? 'Aktiv' : 'Gizli'}</Badge></td>
                    <td className="whitespace-nowrap">
                      <button className="p-1.5 text-ink-muted hover:text-brand" onClick={() => setEdit(p)} aria-label="Redaktə et"><Pencil className="h-4 w-4" /></button>
                      <button className="p-1.5 text-ink-muted hover:text-brand" onClick={() => toggle(p)} aria-label={p.is_active ? 'Gizlət' : 'Aktivləşdir'}>{p.is_active ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
                      <button className="p-1.5 text-ink-muted hover:text-red-600" onClick={() => delProduct(p)} aria-label="Sil"><Trash2 className="h-4 w-4" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
      )}

      {tab === 'inventory' && (
        <Card pad={false}>
          {li ? <Spinner /> : !inv?.items?.length ? <Empty icon={<Boxes />} title="Anbar boşdur" /> : (
            <Table>
              <thead><tr><th>Xammal</th><th>Qalıq</th><th>Minimum hədd</th><th>Vahid dəyəri</th><th>Vəziyyət</th><th /></tr></thead>
              <tbody>
                {inv.items.map((i: any) => (
                  <tr key={i.id} className={i.low ? 'bg-amber-50/50' : ''}>
                    <td className="font-medium">{i.name}</td>
                    <td>
                      <div className="flex items-center gap-1.5">
                        <button className="grid h-8 w-8 place-items-center rounded-lg border border-line hover:border-brand" onClick={() => adjust(i, -1)} aria-label="Azalt"><Minus className="h-3.5 w-3.5" /></button>
                        <input className="input !h-8 !w-20 text-center !px-1" defaultValue={Number(i.qty)} key={i.qty} onBlur={(e) => setQty(i, e.target.value)} aria-label={`${i.name} miqdarı`} />
                        <button className="grid h-8 w-8 place-items-center rounded-lg border border-line hover:border-brand" onClick={() => adjust(i, 1)} aria-label="Artır"><Plus className="h-3.5 w-3.5" /></button>
                        <span className="text-ink-muted text-sm">{i.unit}</span>
                      </div>
                    </td>
                    <td>{Number(i.min_qty)} {i.unit}</td>
                    <td>{fmtAZN(i.unit_cost, 2)}</td>
                    <td>{i.low ? <Badge tone="amber"><AlertTriangle className="h-3 w-3" />Tükənir</Badge> : <Badge tone="green">Normal</Badge>}</td>
                    <td><button className="p-1.5 text-ink-muted hover:text-red-600" onClick={() => delInv(i)} aria-label="Sil"><Trash2 className="h-4 w-4" /></button></td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
          {lowCount > 0 && <div className="p-4 border-t border-line text-sm flex flex-wrap items-center gap-3"><AlertTriangle className="h-4 w-4 text-amber-500" />{lowCount} xammal minimum həddən aşağıdır.<Link href="/panel/terefdasliq" className="link">Sərfəli təchizatçılara bax →</Link></div>}
        </Card>
      )}

      {tab === 'marketing' && (
        <div className="grid lg:grid-cols-[360px_1fr] gap-6">
          <Card title="Parametrlər">
            <div className="grid gap-4">
              <Field label="Məhsul"><Select value={mk.product_id} onChange={(e) => setMk({ ...mk, product_id: e.target.value })}>{(prods?.items ?? []).map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field>
              <Field label="Kanal"><Select value={mk.channel} onChange={(e) => setMk({ ...mk, channel: e.target.value })}><option value="instagram">Instagram paylaşımı</option><option value="whatsapp">WhatsApp mesajı</option><option value="elan">Elan saytı</option></Select></Field>
              <Field label="Ton"><Select value={mk.tone} onChange={(e) => setMk({ ...mk, tone: e.target.value })}><option value="isti">Səmimi</option><option value="rəsmi">Rəsmi</option></Select></Field>
              <Button onClick={genMk} loading={mkBusy} icon={<Sparkles className="h-4 w-4" />}>Mətn hazırla</Button>
            </div>
          </Card>
          <Card title="Hazır mətn" action={mkText && <Button size="sm" variant="soft" icon={<Copy className="h-4 w-4" />} onClick={() => { navigator.clipboard.writeText(mkText); toast('Kopyalandı'); }}>Kopyala</Button>}>
            {mkText ? <Textarea value={mkText} onChange={(e) => setMkText(e.target.value)} className="min-h-[260px] font-[inherit]" /> : <Empty icon={<Megaphone />} title="Mətn hələ hazırlanmayıb" text="Məhsul və kanalı seçib “Mətn hazırla” düyməsini basın. Mətni redaktə edə bilərsiniz." />}
          </Card>
        </div>
      )}

      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Məhsulu redaktə et' : 'Yeni məhsul'} footer={<><Button variant="ghost" onClick={() => setEdit(null)}>Ləğv et</Button><Button onClick={saveProduct}>Yadda saxla</Button></>}>
        {edit && (
          <div className="grid gap-4">
            <Field label="Ad"><Input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label="Təsvir"><Textarea value={edit.description ?? ''} onChange={(e) => setEdit({ ...edit, description: e.target.value })} className="min-h-[70px]" /></Field>
            <div className="grid grid-cols-3 gap-3">
              <Field label="Qiymət (₼)"><Input type="number" step="0.01" min={0} value={edit.price} onChange={(e) => setEdit({ ...edit, price: e.target.value })} /></Field>
              <Field label="Vahid"><Select value={edit.unit} onChange={(e) => setEdit({ ...edit, unit: e.target.value })}>{UNITS.map((u) => <option key={u}>{u}</option>)}</Select></Field>
              <Field label="Topdan (₼)"><Input type="number" step="0.01" min={0} value={edit.wholesale_price ?? ''} onChange={(e) => setEdit({ ...edit, wholesale_price: e.target.value || null })} /></Field>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <Field label="Min. sifariş"><Input type="number" min={1} value={edit.min_order} onChange={(e) => setEdit({ ...edit, min_order: Number(e.target.value) })} /></Field>
              <Field label="Hazırlanma (gün)"><Input type="number" min={0} value={edit.lead_days} onChange={(e) => setEdit({ ...edit, lead_days: Number(e.target.value) })} /></Field>
              <Field label="Aylıq güc"><Input type="number" min={0} value={edit.monthly_capacity} onChange={(e) => setEdit({ ...edit, monthly_capacity: Number(e.target.value) })} /></Field>
            </div>
          </div>
        )}
      </Modal>
      <Modal open={!!invNew} onClose={() => setInvNew(null)} title="Anbara xammal əlavə et" footer={<><Button variant="ghost" onClick={() => setInvNew(null)}>Ləğv et</Button><Button onClick={saveInv}>Əlavə et</Button></>}>
        {invNew && (
          <div className="grid gap-4">
            <Field label="Ad"><Input value={invNew.name} onChange={(e) => setInvNew({ ...invNew, name: e.target.value })} placeholder="Məs., Qoz ləpəsi" /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Miqdar"><Input type="number" min={0} value={invNew.qty} onChange={(e) => setInvNew({ ...invNew, qty: e.target.value })} /></Field>
              <Field label="Vahid"><Select value={invNew.unit} onChange={(e) => setInvNew({ ...invNew, unit: e.target.value })}>{['kq', 'ədəd', 'litr', 'metr', 'qutu'].map((u) => <option key={u}>{u}</option>)}</Select></Field>
              <Field label="Minimum hədd" hint="Bu həddən aşağı düşəndə xəbərdarlıq gələcək"><Input type="number" min={0} value={invNew.min_qty} onChange={(e) => setInvNew({ ...invNew, min_qty: e.target.value })} /></Field>
              <Field label="Vahid dəyəri (₼)"><Input type="number" min={0} step="0.01" value={invNew.unit_cost} onChange={(e) => setInvNew({ ...invNew, unit_cost: e.target.value })} /></Field>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
