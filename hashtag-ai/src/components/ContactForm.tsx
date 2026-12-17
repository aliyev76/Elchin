'use client';
import { useState } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import { api } from './api';
import { Button, Field, Input, Select, Textarea } from './ui';

export default function ContactForm() {
  const [f, setF] = useState({ name: '', contact: '', kind: 'Sahibkaram', note: '', website: '' });
  const [err, setErr] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setLoading(true);
    try {
      await api('/contact', { body: f });
      setSent(true);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  };
  if (sent)
    return (
      <div className="flex flex-col items-center justify-center text-center rounded-2xl bg-brand-50 p-8">
        <CheckCircle2 className="h-12 w-12 text-brand" />
        <p className="text-xl font-bold mt-3">Təşəkkür edirik!</p>
        <p className="text-ink-muted mt-1">Sorğunuz qəbul olundu. Tezliklə sizinlə əlaqə saxlayacağıq.</p>
        <Button variant="secondary" className="mt-5" onClick={() => { setSent(false); setF({ name: '', contact: '', kind: 'Sahibkaram', note: '', website: '' }); }}>Yeni sorğu</Button>
      </div>
    );
  return (
    <form onSubmit={submit} className="grid gap-4" noValidate>
      <Field label="Ad, soyad"><Input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Məsələn, Aygün Məmmədova" /></Field>
      <Field label="Telefon və ya e-poçt" hint="+994 formatında və ya e-poçt ünvanı"><Input required value={f.contact} onChange={(e) => setF({ ...f, contact: e.target.value })} placeholder="+994 50 123 45 67" /></Field>
      <Field label="Sorğu növü">
        <Select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>
          {['Sahibkaram', 'Sifarişçiyəm', 'Dövlət qurumu', 'Tərəfdaşlıq', 'Digər'].map((k) => <option key={k}>{k}</option>)}
        </Select>
      </Field>
      <Field label="Qısa qeyd (istəyə bağlı)" hint={`${f.note.length}/500`}><Textarea maxLength={500} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
      <input tabIndex={-1} autoComplete="off" className="hidden" value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} aria-hidden />
      {err && <p className="text-sm text-red-600">{err}</p>}
      <Button type="submit" loading={loading} icon={<Send className="h-4 w-4" />}>Göndər</Button>
    </form>
  );
}
