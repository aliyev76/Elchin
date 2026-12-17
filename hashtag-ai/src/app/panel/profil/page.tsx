'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { User, Save, Upload, FileText, ShieldCheck, Download, Bell, Lock, ExternalLink } from 'lucide-react';
import { api, useApi, fileToBase64 } from '@/components/api';
import { Badge, Button, Callout, Card, Field, Input, PageHeader, Select, Spinner, StatusBadge, useToast } from '@/components/ui';
import { VERIFY_STATUS, sectorName, fmtDate } from '@/lib/constants';

export default function Profile() {
  const toast = useToast();
  const { data, reload } = useApi<any>('/profile');
  const { data: meta } = useApi<any>('/meta');
  const [f, setF] = useState<any>(null);
  const [pw, setPw] = useState('');
  const [voen, setVoen] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (data) setF({ ...data.profile }); }, [data]);
  if (!data || !f) return <Spinner />;
  const p = data.profile;
  const ent = p.role === 'entrepreneur';
  const channels = new Set(String(f.notify_channels ?? '').split(',').filter(Boolean));
  const toggleCh = (c: string) => { channels.has(c) ? channels.delete(c) : channels.add(c); setF({ ...f, notify_channels: Array.from(channels).join(',') }); };
  const save = async () => {
    setSaving(true);
    try {
      const keys = ['full_name', 'company_name', 'legal_address', 'address', 'signatory', 'iban', 'whatsapp', 'equipment', 'capacity_daily', 'monthly_sales', 'monthly_target', 'notify_channels', 'region_id', 'vat_payer', 'legal_form', 'is_self_employed', 'beneficiary_no'];
      await api('/profile', { method: 'PATCH', body: { ...Object.fromEntries(keys.map((k) => [k, f[k]])), ...(pw ? { password: pw } : {}), ...(voen && voen !== p.voen ? { voen } : {}) } });
      toast('Profil yeniləndi'); setPw(''); reload();
    } catch (e: any) { toast(e.message, 'error'); } finally { setSaving(false); }
  };
  const upload = async (files: FileList | null) => {
    const file = files?.[0]; if (!file) return;
    try { await api('/profile/documents', { body: { filename: file.name, mime: file.type, data: await fileToBase64(file), kind: 'voen' } }); toast('Sənəd yükləndi — profil yoxlamaya göndərildi'); reload(); } catch (e: any) { toast(e.message, 'error'); }
  };
  const exportData = async () => {
    const [prof, tx, prods] = await Promise.all([api('/profile'), api('/finance/transactions'), api('/products?mine=1')]);
    const blob = new Blob([JSON.stringify({ profile: prof.profile, transactions: tx.items, products: prods.items }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'hashtag-melumatlarim.json'; a.click();
  };
  return (
    <div className="space-y-6 max-w-5xl">
      <PageHeader title="Profil" subtitle="Rəsmi məlumatlar, fəaliyyət, bildiriş və təhlükəsizlik ayarları" icon={<User className="h-5 w-5" />}
        actions={<>{ent && <Button variant="secondary" href={`/profil/${p.id}`} icon={<ExternalLink className="h-4 w-4" />}>İctimai profil</Button>}<Button onClick={save} loading={saving} icon={<Save className="h-4 w-4" />}>Yadda saxla</Button></>} />
      <div className="card p-5 flex flex-wrap items-center gap-4">
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-brand text-white text-2xl font-bold">{p.full_name[0]}</span>
        <div className="flex-1"><p className="font-semibold text-lg">{p.full_name}</p><p className="text-sm text-ink-muted">{p.email} · {p.phone} · üzv {fmtDate(p.created_at)}{p.sector ? ` · ${sectorName(p.sector)}` : ''}</p></div>
        <StatusBadge map={VERIFY_STATUS} value={p.verification_status} />
      </div>
      {p.verification_status === 'rejected' && <Callout tone="red" title="Düzəliş tələb olunur">{p.verification_note}</Callout>}
      <div className="grid lg:grid-cols-2 gap-6">
        <Card title="Rəsmi məlumatlar" subtitle="VÖEN dəyişdirildikdə profil yenidən yoxlanılır">
          <div className="grid gap-4">
            <Field label={p.account_type === 'individual' ? 'Ad, soyad' : 'Şirkətin adı'}><Input value={f.full_name ?? ''} onChange={(e) => setF({ ...f, full_name: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="VÖEN"><Input value={voen || p.voen || ''} onChange={(e) => setVoen(e.target.value.replace(/\D/g, '').slice(0, 10))} /></Field>
              <Field label="Hüquqi forma"><Input value={f.legal_form ?? ''} onChange={(e) => setF({ ...f, legal_form: e.target.value })} /></Field>
            </div>
            <Field label="Hüquqi ünvan"><Input value={f.legal_address ?? ''} onChange={(e) => setF({ ...f, legal_address: e.target.value })} /></Field>
            {p.account_type !== 'individual' && <Field label="Səlahiyyətli şəxs"><Input value={f.signatory ?? ''} onChange={(e) => setF({ ...f, signatory: e.target.value })} /></Field>}
            <Field label="IBAN"><Input value={f.iban ?? ''} onChange={(e) => setF({ ...f, iban: e.target.value.toUpperCase() })} /></Field>
            <label className="flex items-center gap-3 text-sm"><input type="checkbox" checked={!!f.vat_payer} onChange={(e) => setF({ ...f, vat_payer: e.target.checked })} className="h-4 w-4 accent-brand" />ƏDV ödəyicisiyəm</label>
          </div>
        </Card>
        <Card title="Fəaliyyət">
          <div className="grid gap-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Rayon"><Select value={f.region_id ?? ''} onChange={(e) => setF({ ...f, region_id: Number(e.target.value) })}>{(meta?.regions ?? []).map((r: any) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select></Field>
              <Field label="WhatsApp"><Input value={f.whatsapp ?? ''} onChange={(e) => setF({ ...f, whatsapp: e.target.value })} /></Field>
            </div>
            <Field label="Faktiki ünvan"><Input value={f.address ?? ''} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>
            {ent && (
              <>
                <Field label="Avadanlıqlar"><Input value={f.equipment ?? ''} onChange={(e) => setF({ ...f, equipment: e.target.value })} /></Field>
                <div className="grid grid-cols-3 gap-3">
                  <Field label="Gündəlik güc"><Input type="number" min={0} value={f.capacity_daily ?? 0} onChange={(e) => setF({ ...f, capacity_daily: Number(e.target.value) })} /></Field>
                  <Field label="Aylıq satış (₼)"><Input type="number" min={0} value={f.monthly_sales ?? 0} onChange={(e) => setF({ ...f, monthly_sales: Number(e.target.value) })} /></Field>
                  <Field label="Aylıq hədəf (₼)"><Input type="number" min={0} value={f.monthly_target ?? 0} onChange={(e) => setF({ ...f, monthly_target: Number(e.target.value) })} /></Field>
                </div>
                <label className="flex items-center gap-3 text-sm"><input type="checkbox" checked={!!f.is_self_employed} onChange={(e) => setF({ ...f, is_self_employed: e.target.checked })} className="h-4 w-4 accent-brand" />Özünüməşğulluq proqramının iştirakçısıyam {f.beneficiary_no && <Badge tone="gray">{f.beneficiary_no}</Badge>}</label>
              </>
            )}
          </div>
        </Card>
        <Card title="Sənədlər" action={<ShieldCheck className="h-5 w-5 text-brand" />}>
          <div className="space-y-2">
            {data.documents.map((d: any) => <a key={d.id} href={`/api/documents/${d.id}`} target="_blank" className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5 text-sm hover:border-brand"><FileText className="h-4 w-4 text-brand" /><span className="flex-1 truncate">{d.filename}</span><span className="text-xs text-ink-muted">{Math.round(d.size / 1024)} KB</span></a>)}
            {!data.documents.length && <p className="text-sm text-ink-muted">Sənəd yüklənməyib.</p>}
            <label className="flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-brand-200 p-4 text-sm font-medium text-brand cursor-pointer hover:border-brand"><Upload className="h-4 w-4" />VÖEN şəhadətnaməsi yüklə<input type="file" accept=".pdf,.png,.jpg,.jpeg" className="hidden" onChange={(e) => upload(e.target.files)} /></label>
          </div>
        </Card>
        <Card title="Bildiriş kanalları" action={<Bell className="h-5 w-5 text-brand" />}>
          <div className="space-y-2">
            {[['app', 'Platforma daxili'], ['sms', 'SMS'], ['whatsapp', 'WhatsApp'], ['email', 'E-poçt']].map(([k, l]) => (
              <label key={k} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5 text-sm cursor-pointer"><input type="checkbox" checked={channels.has(k)} disabled={k === 'app'} onChange={() => toggleCh(k)} className="h-4 w-4 accent-brand" />{l}</label>
            ))}
          </div>
        </Card>
        <Card title="Təhlükəsizlik və məlumatlar" action={<Lock className="h-5 w-5 text-brand" />}>
          <div className="grid gap-4">
            <Field label="Yeni şifrə" hint="Ən azı 8 simvol; boş qalsa dəyişmir"><Input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /></Field>
            <Button variant="secondary" icon={<Download className="h-4 w-4" />} onClick={exportData}>Məlumatlarımı ixrac et (JSON)</Button>
            <p className="text-xs text-ink-muted">Hesabın tam silinməsi üçün <Link href="/#elaqe" className="link">dəstək xidmətinə</Link> müraciət edin — bütün məlumatlar 30 gün ərzində silinir.</p>
          </div>
        </Card>
      </div>
    </div>
  );
}
