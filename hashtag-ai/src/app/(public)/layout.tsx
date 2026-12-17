import PublicHeader from '@/components/PublicHeader';
import PublicFooter from '@/components/PublicFooter';
import { getUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser().catch(() => null);
  return (
    <>
      <PublicHeader loggedIn={!!user} />
      <main>{children}</main>
      <PublicFooter />
    </>
  );
}
