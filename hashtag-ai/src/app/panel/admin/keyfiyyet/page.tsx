'use client';
import { ClipboardCheck, CheckCircle2, XCircle } from 'lucide-react';
import { useApi } from '@/components/api';
import { Badge, Card, Empty, PageHeader, Spinner, Stat, Table } from '@/components/ui';
import { fmtDate } from '@/lib/constants';

const LABEL: Record<string, string> = { miqdar: 'Miqdar', qablasdirma: 'Qablaşdırma', keyfiyyet: 'Keyfiyyət', etiket: 'Etiket', vaxtinda: 'Vaxtında' };

export default function Quality() {
  const { data, loading } = useApi<any>('/admin/quality');
  if (loading || !data) return <Spinner />;
  const pass = data.checks.filter((c: any) => c.result === 'pass').length;
  const avgDef = data.checks.length ? data.checks.reduce((s: number, c: any) => s + c.defects / Math.max(1, c.sample_size), 0) / data.checks.length : 0;
  return (
    <div className="space-y-6">
      <PageHeader title="Keyfiyyətə nəzarət" subtitle="Təhvil zamanı aparılan nümunə yoxlamaları və icraçıların keyfiyyət göstəriciləri" icon={<ClipboardCheck className="h-5 w-5" />} />
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <Stat label="Yoxlamalar" value={data.checks.length} icon={<ClipboardCheck className="h-5 w-5" />} />
        <Stat label="Uğurlu" value={pass} tone="green" icon={<CheckCircle2 className="h-5 w-5" />} hint={data.checks.length ? `${Math.round((pass / data.checks.length) * 100)}%` : undefined} />
        <Stat label="Uğursuz" value={data.checks.length - pass} tone="red" icon={<XCircle className="h-5 w-5" />} />
        <Stat label="Orta qüsur dərəcəsi" value={`${(avgDef * 100).toFixed(1)}%`} tone="amber" hint="Hədd: 5%" />
      </div>
      <Card title="İcraçılar üzrə" pad={false}>
        <Table><thead><tr><th>İcraçı</th><th>Yoxlama</th><th>Uğurlu</th><th>Orta qüsur</th></tr></thead>
          <tbody>{data.by_executor.map((e: any) => <tr key={e.executor}><td className="font-medium">{e.executor}</td><td>{e.checks}</td><td>{e.passed}</td><td><Badge tone={Number(e.defect_pct) <= 5 ? 'green' : 'red'}>{Number(e.defect_pct ?? 0).toFixed(1)}%</Badge></td></tr>)}</tbody></Table>
      </Card>
      <Card title="Yoxlama jurnalı" pad={false}>
        {!data.checks.length ? <Empty title="Yoxlama yoxdur" /> : (
          <Table><thead><tr><th>Tarix</th><th>Sifariş</th><th>İcraçı</th><th>Yoxlayan</th><th>Nümunə</th><th>Meyarlar</th><th>Nəticə</th></tr></thead>
            <tbody>{data.checks.map((c: any) => (
              <tr key={c.id}><td className="whitespace-nowrap">{fmtDate(c.created_at)}</td><td className="max-w-[220px] truncate">{c.order_title}</td><td>{c.executor}</td><td>{c.inspector}</td>
                <td>{c.defects}/{c.sample_size}</td>
                <td><div className="flex flex-wrap gap-1">{Object.entries(c.checklist).map(([k, v]) => <Badge key={k} tone={v ? 'green' : 'red'}>{LABEL[k] ?? k}</Badge>)}</div></td>
                <td>{c.result === 'pass' ? <Badge tone="green">Uğurlu</Badge> : <Badge tone="red">Uğursuz</Badge>}</td></tr>
            ))}</tbody></Table>
        )}
      </Card>
    </div>
  );
}
