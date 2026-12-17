import { redirect } from 'next/navigation';
import { getUser } from '@/lib/auth';
import PanelShell from '@/components/PanelShell';

export const dynamic = 'force-dynamic';

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  if (!user) redirect('/giris');
  return <PanelShell user={user}>{children}</PanelShell>;
}
