'use client';
import { useState } from 'react';
import { ShieldCheck, FileText, Check, X, Database } from 'lucide-react';
import { api, useApi } from '@/components/api';
import { Badge, Button, Callout, Empty, Field, Modal, PageHeader, Spinner, Textarea, useToast } from '@/components/ui';
import { fmtDate, sectorName } from '@/lib/constants';

export default function Verification() {
  const toast = useToast();
  const { data, loading, reload } = useApi<any>('/admin/verification');
  const [reject, setReject] = useState<any>(null);
  const decide = async (id: number, decision: string, note?: string) => {
    try { await api(`/admin/verification/${id}`, { body: { decision, note } }); toast(decision === 'approve' ? 'Profil təsdiqləndi — istifadəçiyə SMS göndərildi' : 'Düzəliş tələbi göndərildi'); setReject(null); reload(); } catch (e: any) { toast(e.message, 'error'); }
  };
  return (
    <div className="space-y-6">
      <PageHeader title="Verifikasiya növbəsi" subtitle="Sənədləri və VÖEN reyestr məlumatını yoxlayıb profili təsdiqləyin" icon={<ShieldCheck className="h-5 w-5" />} />
      {loading || !data ? <Spinner /> : !data.items.length ? <Empty icon={<ShieldCheck />} title="Növbə boşdur" text="Yoxlama gözləyən profil yoxdur." /> : (
        <div className="grid xl:grid-cols-2 gap-4">
          {data.items.map((u: any) => (
            <div key={u.id} className="card p-5">
              <div className="flex items-start justify-between gap-3">
                <div><p className="font-semibold text-lg">{u.full_name}</p><p className="text-sm text-ink-muted">{u.email} · {u.phone}</p></div>
                <Badge tone="amber">Yoxlanılır</Badge>
              </div>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm mt-4">
                <dt className="text-ink-muted">Hesab növü</dt><dd>{{ individual: 'Fərdi sahibkar', legal: 'Hüquqi şəxs', customer: 'Sifarişçi', supplier: 'Təchizatçı' }[u.account_type as string]}</dd>
                <dt className="text-ink-muted">VÖEN</dt><dd className="font-mono">{u.voen ?? '—'}</dd>
                <dt className="text-ink-muted">Sahə / rayon</dt><dd>{sectorName(u.sector)} · {u.region}</dd>
                <dt className="text-ink-muted">Ünvan</dt><dd>{u.legal_address ?? u.address ?? '—'}</dd>
                <dt className="text-ink-muted">Avadanlıq / güc</dt><dd>{u.equipment ?? '—'} · {u.capacity_daily}/gün</dd>
                <dt className="text-ink-muted">Özünüməşğulluq</dt><dd>{u.is_self_employed ? `Bəli${u.beneficiary_no ? ` (${u.beneficiary_no})` : ''}` : 'Xeyr'}</dd>
                <dt className="text-ink-muted">Müraciət</dt><dd>{fmtDate(u.created_at)}</dd>
              </dl>
              <div className="mt-4">
                {u.registry_name ? <Callout tone={u.registry_status === 'active' ? 'green' : 'red'} icon={<Database className="h-5 w-5 shrink-0" />}>Reyestr (demo): <b>{u.registry_name}</b> · {u.taxpayer_type} · {u.registry_status === 'active' ? 'aktiv' : 'aktiv deyil'}{u.registry_name !== u.full_name && <> — <b>ad uyğun gəlmir</b></>}</Callout> : <Callout tone="amber" icon={<Database className="h-5 w-5 shrink-0" />}>VÖEN reyestrdə tapılmadı — sənədləri diqqətlə yoxlayın.</Callout>}
              </div>
              <div className="mt-3 space-y-2">
                {u.documents.map((d: any) => <a key={d.id} href={`/api/documents/${d.id}`} target="_blank" className="flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-sm hover:border-brand"><FileText className="h-4 w-4 text-brand" />{d.filename}<span className="ml-auto text-xs text-ink-muted">{Math.round(d.size / 1024)} KB</span></a>)}
                {!u.documents.length && <p className="text-sm text-ink-muted">Sənəd yüklənməyib.</p>}
              </div>
              <div className="flex gap-2 mt-4">
                <Button icon={<Check className="h-4 w-4" />} onClick={() => decide(u.id, 'approve')}>Təsdiqlə</Button>
                <Button variant="danger" icon={<X className="h-4 w-4" />} onClick={() => setReject({ id: u.id, note: '' })}>Düzəliş tələb et</Button>
              </div>
            </div>
          ))}
        </div>
      )}
      <Modal open={!!reject} onClose={() => setReject(null)} title="Düzəliş tələbi" footer={<><Button variant="ghost" onClick={() => setReject(null)}>Ləğv et</Button><Button variant="danger" onClick={() => decide(reject.id, 'reject', reject.note)}>Göndər</Button></>}>
        {reject && <Field label="Səbəb"><Textarea value={reject.note} onChange={(e) => setReject({ ...reject, note: e.target.value })} placeholder="Məs., VÖEN şəhadətnaməsinin surəti oxunmur" /></Field>}
      </Modal>
    </div>
  );
}
