'use client';
import Link from 'next/link';
import { Users, ShieldCheck, ClipboardList, Wallet, Percent, Bot, AlertTriangle, Download, ClipboardCheck, Crown, Database, Cpu } from 'lucide-react';
import { useApi } from '../api';
import { Badge, Button, Card, Spinner, Stat } from '../ui';
import { SimpleBars, monthLabel } from '../charts';
import { fmtAZN, fmtNum } from '@/lib/constants';

export default function AdminHome() {
  const { data } = useApi<any>('/admin/stats');
  if (!data) return <Spinner />;
  const s = data.stats;
  const qcTotal = s.qc_pass + s.qc_fail;
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div><h1 className="text-2xl font-bold tracking-tight">Platforma icmalı</h1><p className="text-ink-muted mt-1">Bütün göstəricilər real vaxtda verilənlər bazasından hesablanır.</p></div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" href="/api/admin/export?type=users" icon={<Download className="h-4 w-4" />}>İstifadəçilər CSV</Button>
          <Button variant="secondary" size="sm" href="/api/admin/export?type=orders" icon={<Download className="h-4 w-4" />}>Sifarişlər CSV</Button>
          <Button variant="secondary" size="sm" href="/api/admin/export?type=payments" icon={<Download className="h-4 w-4" />}>Ödənişlər CSV</Button>
        </div>
      </div>
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <Stat label="Sahibkarlar" value={fmtNum(s.entrepreneurs)} hint={`${s.self_employed} özünüməşğul · ${s.customers} sifarişçi`} icon={<Users className="h-5 w-5" />} />
        <Stat label="Sifariş dövriyyəsi (GMV)" value={fmtAZN(s.gmv)} hint={`Təhlükəsiz hesabda: ${fmtAZN(s.escrow_balance)}`} icon={<Wallet className="h-5 w-5" />} tone="green" />
        <Stat label="Komissiya gəliri" value={fmtAZN(s.commission, 2)} hint={`Abunəlik: ${fmtAZN(s.subscriptions, 2)} · ${s.premium_users} premium`} icon={<Percent className="h-5 w-5" />} tone="amber" />
        <Stat label="Aktiv sifarişlər" value={s.active_orders} hint={`${s.completed_orders} tamamlanıb · ${s.disputes} mübahisə`} icon={<ClipboardList className="h-5 w-5" />} />
      </div>
      <div className="grid md:grid-cols-3 gap-4">
        <Link href="/panel/admin/verifikasiya" className="card p-5 flex items-center gap-4 hover:border-brand/40">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-amber-50 text-amber-600"><ShieldCheck className="h-5 w-5" /></span>
          <div className="flex-1"><p className="font-semibold">Verifikasiya növbəsi</p><p className="text-sm text-ink-muted">{s.pending_verification} profil gözləyir</p></div>
          {s.pending_verification > 0 && <Badge tone="amber">{s.pending_verification}</Badge>}
        </Link>
        <Link href="/panel/admin/keyfiyyet" className="card p-5 flex items-center gap-4 hover:border-brand/40">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-50 text-emerald-600"><ClipboardCheck className="h-5 w-5" /></span>
          <div className="flex-1"><p className="font-semibold">Keyfiyyət yoxlamaları</p><p className="text-sm text-ink-muted">{qcTotal ? Math.round((s.qc_pass / qcTotal) * 100) : 0}% uğurlu · {qcTotal} yoxlama</p></div>
        </Link>
        <Link href="/panel/admin/muracietler" className="card p-5 flex items-center gap-4 hover:border-brand/40">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand"><AlertTriangle className="h-5 w-5" /></span>
          <div className="flex-1"><p className="font-semibold">Müraciətlər</p><p className="text-sm text-ink-muted">{s.open_contacts} cavabsız</p></div>
        </Link>
      </div>
      <div className="grid xl:grid-cols-2 gap-6">
        <Card title="Aylıq dövriyyə" subtitle="Təhlükəsiz ödənişlər üzrə">
          <SimpleBars data={data.monthly.map((m: any) => ({ ...m, label: monthLabel(m.month), gmv: Number(m.gmv) }))} x="label" y="gmv" />
        </Card>
        <Card title="Sahələr üzrə sahibkarlar">
          <SimpleBars data={data.by_sector.slice(0, 8).map((x: any) => ({ ...x, short: x.sector.split(' ')[0] }))} x="short" y="n" money={false} color="#5B8FE0" />
        </Card>
      </div>
      <div className="grid xl:grid-cols-3 gap-6">
        <Card title="Ən fəal rayonlar">
          <div className="space-y-2.5">
            {data.top_regions.map((r: any) => (
              <div key={r.name}>
                <div className="flex justify-between text-sm"><span>{r.name}</span><b>{r.n}</b></div>
                <div className="h-1.5 rounded-full bg-brand-50 mt-1"><div className="h-full rounded-full bg-brand" style={{ width: `${(r.n / data.top_regions[0].n) * 100}%` }} /></div>
              </div>
            ))}
          </div>
        </Card>
        <Card title="AI monitorinqi">
          <div className="space-y-3 text-sm">
            <div className="flex items-center gap-3"><Bot className="h-5 w-5 text-brand" /><span className="flex-1">AI sorğuları</span><b>{s.ai_queries}</b></div>
            <div className="flex items-center gap-3"><span className="w-5 text-center">👍</span><span className="flex-1">Faydalı qiymətləndirmə</span><b>{s.ai_useful}</b></div>
            <div className="flex items-center gap-3"><span className="w-5 text-center">👎</span><span className="flex-1">Faydasız qiymətləndirmə</span><b>{s.ai_not_useful}</b></div>
            <div className="flex items-center gap-3"><Crown className="h-5 w-5 text-amber-500" /><span className="flex-1">Premium istifadəçilər</span><b>{s.premium_users}</b></div>
          </div>
        </Card>
        <Card title="Sistem və inteqrasiyalar">
          <div className="space-y-2 text-sm">
            <div className="flex items-center gap-2"><Database className="h-4 w-4 text-brand" /><span className="flex-1">Verilənlər bazası</span><Badge>{data.system.db_kind === 'postgres' ? 'PostgreSQL' : 'PGlite (daxili PostgreSQL)'}</Badge></div>
            <div className="flex items-center gap-2"><Cpu className="h-4 w-4 text-brand" /><span className="flex-1">Coğrafi mühərrik</span><Badge>{data.system.geo_engine === 'postgis' ? 'PostGIS' : 'Haversine (SQL)'}</Badge></div>
            {Object.entries({ ai: 'AI provayderi', payments: 'Ödəniş şlüzü', sms: 'SMS', whatsapp: 'WhatsApp', esign: 'Elektron imza', voen: 'VÖEN reyestri' }).map(([k, label]) => (
              <div key={k} className="flex items-center justify-between"><span>{label}</span><Badge tone={data.integrations[k] === 'demo' ? 'amber' : 'green'}>{data.integrations[k] === 'demo' ? 'Demo rejim' : data.integrations[k]}</Badge></div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
