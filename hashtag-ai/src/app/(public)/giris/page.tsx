'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { LogIn, Store, Building2, ShieldCheck } from 'lucide-react';
import { api } from '@/components/api';
import { Button, Field, Input } from '@/components/ui';

const DEMO = [
  { email: 'sahibkar@hashtag.az', label: 'Sahibkar', who: 'Aygün Məmmədova · şirniyyatçı, Şəki', icon: Store },
  { email: 'sifarisci@hashtag.az', label: 'Sifarişçi', who: 'Ulduz Korporativ Həllər MMC', icon: Building2 },
  { email: 'admin@hashtag.az', label: 'Administrator', who: 'Platforma idarəçisi', icon: ShieldCheck },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState<string | null>(null);
  const login = async (e?: React.FormEvent, demo?: string) => {
    e?.preventDefault();
    setErr(null);
    setLoading(demo ?? 'form');
    try {
      await api('/auth/login', { body: { email: demo ?? email, password: demo ? 'Demo123!' : password } });
      router.push('/panel');
      router.refresh();
    } catch (e: any) {
      setErr(e.message);
      setLoading(null);
    }
  };
  return (
    <div className="container-x py-14 grid lg:grid-cols-2 gap-10 items-start">
      <div className="card p-8 max-w-md w-full mx-auto lg:mx-0 lg:ml-auto">
        <h1 className="text-2xl font-bold">Daxil ol</h1>
        <p className="text-ink-muted mt-1">Hesabınız yoxdur? <Link href="/qeydiyyat" className="link">Pulsuz qeydiyyat</Link></p>
        <form onSubmit={login} className="grid gap-4 mt-6">
          <Field label="E-poçt və ya telefon"><Input autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ad@nümunə.az" required /></Field>
          <Field label="Şifrə"><Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></Field>
          {err && <p className="text-sm text-red-600" role="alert">{err}</p>}
          <Button type="submit" loading={loading === 'form'} icon={<LogIn className="h-4 w-4" />}>Daxil ol</Button>
        </form>
      </div>
      <div className="max-w-md w-full mx-auto lg:mx-0">
        <p className="text-sm font-semibold text-brand uppercase tracking-wider">İdeaton nümayişi</p>
        <h2 className="text-xl font-bold mt-1">Demo hesabla bir kliklə daxil olun</h2>
        <p className="text-sm text-ink-muted mt-1">Bütün hesablar və məlumatlar sintetikdir. Şifrə: <code className="bg-brand-50 px-1.5 py-0.5 rounded">Demo123!</code></p>
        <div className="grid gap-3 mt-5">
          {DEMO.map(({ email, label, who, icon: I }) => (
            <button key={email} onClick={() => login(undefined, email)} disabled={!!loading} className="card p-4 flex items-center gap-4 text-left hover:border-brand/50 hover:shadow-pop transition disabled:opacity-60">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand"><I className="h-5 w-5" /></span>
              <span className="flex-1"><span className="font-semibold block">{label}</span><span className="text-sm text-ink-muted">{who}</span><span className="text-xs text-ink-muted block">{email}</span></span>
              <span className="text-sm font-semibold text-brand">{loading === email ? '…' : 'Daxil ol →'}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
