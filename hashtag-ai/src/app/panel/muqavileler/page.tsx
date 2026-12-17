'use client';
import Link from 'next/link';
import { FileSignature } from 'lucide-react';
import { useApi } from '@/components/api';
import { Card, Empty, PageHeader, Spinner, StatusBadge, Table } from '@/components/ui';
import { CONTRACT_STATUS, fmtAZN, fmtDate } from '@/lib/constants';

export default function Contracts() {
  const { data, loading } = useApi<any>('/contracts');
  const { data: me } = useApi<any>('/auth/me');
  return (
    <div className="space-y-6">
      <PageHeader title="Elektron müqavilələr" subtitle="Sifarişlər üzrə avtomatik hazırlanan müqavilələr. SMS kodu ilə imzalanır, sənədin bütövlüyü SHA-256 ilə qorunur." icon={<FileSignature className="h-5 w-5" />} />
      <Card pad={false}>
        {loading ? <Spinner /> : !data?.items?.length ? <Empty icon={<FileSignature />} title="Müqavilə yoxdur" text="Sifariş təsdiqləndikdə müqavilə avtomatik yaranır." /> : (
          <Table>
            <thead><tr><th>№</th><th>Mövzu</th><th>Qarşı tərəf</th><th className="text-right">Məbləğ</th><th>Status</th><th>Tarix</th><th /></tr></thead>
            <tbody>
              {data.items.map((c: any) => {
                const mine = c.party_a === me?.user?.id ? !c.signed_a_at : c.party_b === me?.user?.id ? !c.signed_b_at : false;
                return (
                  <tr key={c.id} className="hover:bg-brand-50/40">
                    <td className="font-mono text-xs whitespace-nowrap">{c.number}</td>
                    <td><Link href={`/panel/muqavileler/${c.id}`} className="font-medium hover:text-brand">{c.title}</Link></td>
                    <td>{c.party_a === me?.user?.id ? c.party_b_name : c.party_a_name}</td>
                    <td className="text-right font-semibold whitespace-nowrap">{fmtAZN(c.amount, 2)}</td>
                    <td><StatusBadge map={CONTRACT_STATUS} value={c.status} /></td>
                    <td className="whitespace-nowrap">{fmtDate(c.created_at)}</td>
                    <td>{mine && c.status !== 'cancelled' && <Link href={`/panel/muqavileler/${c.id}`} className="text-sm link whitespace-nowrap">İmzala →</Link>}</td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Card>
    </div>
  );
}
