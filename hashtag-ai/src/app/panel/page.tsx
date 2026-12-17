import { redirect } from 'next/navigation';
import { getUser } from '@/lib/auth';
import EntrepreneurHome from '@/components/dash/EntrepreneurHome';
import CustomerHome from '@/components/dash/CustomerHome';
import AdminHome from '@/components/dash/AdminHome';

export const metadata = { title: 'İcmal' };

export default async function PanelHome() {
  const u = await getUser();
  if (!u) redirect('/giris');
  if (u.role === 'admin') return <AdminHome />;
  if (u.role === 'customer') return <CustomerHome name={u.full_name} />;
  return <EntrepreneurHome name={u.full_name} verification={u.verification_status} />;
}
