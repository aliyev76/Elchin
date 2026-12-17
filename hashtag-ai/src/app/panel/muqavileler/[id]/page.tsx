'use client';
import { use, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Printer, FileSignature, ShieldCheck, ShieldAlert, CheckCircle2, Clock } from 'lucide-react';
import { api, useApi } from '@/components/api';
import { Button, Callout, ErrorBox, Field, Input, Modal, Spinner, StatusBadge, useToast } from '@/components/ui';
import { CONTRACT_STATUS, fmtDate } from '@/lib/constants';

export default function ContractPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const toast = useToast();
  const { data, loading, error, reload } = useApi<any>(`/contracts/${id}`);
  const [otp, setOtp] = useState<{ open: boolean; demo?: string; code: string }>({ open: false, code: '' });
  const [busy, setBusy] = useState(false);
  if (loading) return <Spinner />;
  if (error || !data) return <ErrorBox error={error ?? 'Tapılmadı'} />;
  const c = data.contract;
  const mySigned = data.side === 'a' ? c.signed_a_at : data.side === 'b' ? c.signed_b_at : true;
  const request = async () => { setBusy(true); try { const r = await api(`/contracts/${id}/otp`, { body: {} }); setOtp({ open: true, demo: r.demo_code, code: '' }); } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); } };
  const sign = async () => { setBusy(true); try { await api(`/contracts/${id}/sign`, { body: { code: otp.code } }); toast('Müqavilə imzalandı'); setOtp({ open: false, code: '' }); reload(); } catch (e: any) { toast(e.message, 'error'); } finally { setBusy(false); } };
  return (
    <div className="space-y-5 max-w-4xl">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link href="/panel/muqavileler" className="inline-flex items-center gap-1 text-sm text-ink-muted hover:text-brand"><ArrowLeft className="h-4 w-4" />Müqavilələr</Link>
        <div className="flex gap-2">
          <Button variant="secondary" icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>Çap et / PDF</Button>
          {!mySigned && c.status !== 'cancelled' && <Button icon={<FileSignature className="h-4 w-4" />} loading={busy} onClick={request}>SMS kodu ilə imzala</Button>}
        </div>
      </div>
      <div className="no-print grid sm:grid-cols-3 gap-3">
        <div className="card p-4 text-sm"><p className="text-ink-muted">Status</p><div className="mt-1"><StatusBadge map={CONTRACT_STATUS} value={c.status} /></div></div>
        <div className="card p-4 text-sm"><p className="text-ink-muted">Sifarişçi imzası</p><p className="font-medium mt-1 flex items-center gap-1">{c.signed_a_at ? <><CheckCircle2 className="h-4 w-4 text-emerald-600" />{fmtDate(c.signed_a_at)}</> : <><Clock className="h-4 w-4 text-amber-500" />Gözlənilir</>}</p></div>
        <div className="card p-4 text-sm"><p className="text-ink-muted">İcraçı imzası</p><p className="font-medium mt-1 flex items-center gap-1">{c.signed_b_at ? <><CheckCircle2 className="h-4 w-4 text-emerald-600" />{fmtDate(c.signed_b_at)}</> : <><Clock className="h-4 w-4 text-amber-500" />Gözlənilir</>}</p></div>
      </div>
      <div className="no-print">{c.integrity_ok ? <Callout tone="green" icon={<ShieldCheck className="h-5 w-5 shrink-0" />}>Sənədin bütövlüyü təsdiqləndi (SHA-256: <span className="font-mono text-xs break-all">{c.hash}</span>)</Callout> : <Callout tone="red" icon={<ShieldAlert className="h-5 w-5 shrink-0" />}>Diqqət: sənədin heşi uyğun gəlmir.</Callout>}</div>
      <article className="card print-area p-8 sm:p-12 font-serif">
        <div className="flex justify-between text-sm text-ink-muted mb-6 font-sans"><span>№ {c.number}</span><span>{fmtDate(c.created_at)}</span></div>
        {c.body.split('\n').map((line: string, i: number) => (
          line === line.toUpperCase() && line.trim().length > 3 && !/\d/.test(line.slice(0, 2)) ? <h2 key={i} className="font-sans font-bold text-center text-lg my-3">{line}</h2>
            : /^\d\.\s[A-ZƏÜÖĞIÇŞ]/.test(line) && line === line.toUpperCase() ? <h3 key={i} className="font-sans font-semibold mt-5 mb-1">{line}</h3>
            : line ? <p key={i} className="text-[15px] leading-relaxed mb-1.5">{line}</p> : <div key={i} className="h-2" />
        ))}
        <div className="grid grid-cols-2 gap-8 mt-12 font-sans text-sm">
          <div><p className="font-semibold">Sifarişçi</p><p>{c.party_a_name}</p><p className="mt-6 border-t border-ink/40 pt-1 text-ink-muted">{c.signed_a_at ? `Elektron imzalanıb: ${new Date(c.signed_a_at).toLocaleString('az-AZ')}` : 'İmza'}</p></div>
          <div><p className="font-semibold">İcraçı</p><p>{c.party_b_name}</p><p className="mt-6 border-t border-ink/40 pt-1 text-ink-muted">{c.signed_b_at ? `Elektron imzalanıb: ${new Date(c.signed_b_at).toLocaleString('az-AZ')}` : 'İmza'}</p></div>
        </div>
        <p className="text-xs text-ink-muted mt-10 font-sans">Şablon nümunədir; real istifadədən əvvəl hüquqşünas tərəfindən təsdiqlənməlidir.</p>
      </article>
      <Modal open={otp.open} onClose={() => setOtp({ open: false, code: '' })} title="Elektron imza" footer={<><Button variant="ghost" onClick={() => setOtp({ open: false, code: '' })}>Ləğv et</Button><Button onClick={sign} loading={busy} disabled={otp.code.length !== 6}>İmzala</Button></>}>
        <p className="text-sm">Telefonunuza göndərilən 6 rəqəmli kodu daxil edin.</p>
        <Field label="SMS kodu" className="mt-4"><Input value={otp.code} onChange={(e) => setOtp({ ...otp, code: e.target.value.replace(/\D/g, '').slice(0, 6) })} inputMode="numeric" autoFocus className="text-center text-xl tracking-[0.5em]" /></Field>
        {otp.demo && <p className="hint mt-2">Demo SMS rejimi: kod <b className="text-brand">{otp.demo}</b> <button className="link ml-1" onClick={() => setOtp({ ...otp, code: otp.demo! })}>daxil et</button></p>}
        <p className="text-xs text-ink-muted mt-4">Real rejimdə gücləndirilmiş elektron imza üçün ASAN İmza / SİMA İmza inteqrasiyası nəzərdə tutulub.</p>
      </Modal>
    </div>
  );
}
