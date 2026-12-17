'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Users, Search, Download, Ban, CheckCircle2 } from 'lucide-react';
import { api, useApi } from '@/components/api';
import { Badge, Button, Card, Input, PageHeader, Select, Spinner, StatusBadge, Table, useToast } from '@/components/ui';
import { VERIFY_STATUS, fmtDate, sectorName } from '@/lib/constants';

export default function AdminUsers() {
  const toast = useToast();
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [dq, setDq] = useState('');
  useEffect(() => { const t = setTimeout(() => setDq(q), 300); return () => clearTimeout(t); }, [q]);
  const { data, loading, reload } = useApi<any>(`/admin/users?${new URLSearchParams({ ...(role ? { role } : {}), ...(status ? { status } : {}), ...(dq ? { q: dq } : {}) })}`);
  const block = async (u: any) => { await api(`/admin/users/${u.id}`, { method: 'PATCH', body: { is_blocked: !u.is_blocked } }); toast(u.is_blocked ? 'Blok götürüldü' : 'İstifadəçi bloklandı'); reload(); };
  return (
    <div className="space-y-6">
      <PageHeader title="İstifadəçilər" subtitle="Sahibkarlar, sifarişçilər və administratorlar" icon={<Users className="h-5 w-5" />} actions={<Button variant="secondary" href="/api/admin/export?type=users" icon={<Download className="h-4 w-4" />}>CSV</Button>} />
      <div className="card p-4 grid md:grid-cols-[1fr_200px_200px] gap-3">
        <div className="relative"><Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" /><Input className="pl-9" placeholder="Ad, e-poçt və ya VÖEN" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Axtarış" /></div>
        <Select value={role} onChange={(e) => setRole(e.target.value)} aria-label="Rol"><option value="">Bütün rollar</option><option value="entrepreneur">Sahibkar</option><option value="customer">Sifarişçi</option><option value="admin">Administrator</option></Select>
        <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status"><option value="">Bütün statuslar</option>{Object.entries(VERIFY_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select>
      </div>
      <Card pad={false}>
        {loading || !data ? <Spinner /> : (
          <Table>
            <thead><tr><th>Ad</th><th>Rol</th><th>VÖEN</th><th>Sahə / rayon</th><th>Reytinq</th><th>Status</th><th>Qeydiyyat</th><th /></tr></thead>
            <tbody>
              {data.items.map((u: any) => (
                <tr key={u.id} className={u.is_blocked ? 'opacity-50' : ''}>
                  <td><Link href={u.role !== 'admin' ? `/profil/${u.id}` : '#'} className="font-medium hover:text-brand">{u.full_name}</Link><p className="text-xs text-ink-muted">{u.email} · {u.phone}</p></td>
                  <td><Badge tone={u.role === 'admin' ? 'violet' : u.role === 'customer' ? 'gray' : 'blue'}>{{ entrepreneur: 'Sahibkar', customer: 'Sifarişçi', admin: 'Admin' }[u.role as string]}</Badge>{u.is_self_employed && <Badge tone="green" className="ml-1">ÖM</Badge>}{u.plan === 'premium' && <Badge tone="amber" className="ml-1">Premium</Badge>}</td>
                  <td className="font-mono text-xs">{u.voen ?? '—'}</td>
                  <td className="text-sm">{u.sector ? sectorName(u.sector) : '—'}<p className="text-xs text-ink-muted">{u.region}</p></td>
                  <td>{u.rating_count ? `★ ${Number(u.rating_avg).toFixed(1)} (${u.rating_count})` : '—'}</td>
                  <td>{u.role !== 'admin' && <StatusBadge map={VERIFY_STATUS} value={u.verification_status} />}</td>
                  <td className="whitespace-nowrap">{fmtDate(u.created_at)}</td>
                  <td>{u.role !== 'admin' && <Button size="sm" variant={u.is_blocked ? 'soft' : 'danger'} icon={u.is_blocked ? <CheckCircle2 className="h-4 w-4" /> : <Ban className="h-4 w-4" />} onClick={() => block(u)}>{u.is_blocked ? 'Aktivləşdir' : 'Blokla'}</Button>}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </div>
  );
}
