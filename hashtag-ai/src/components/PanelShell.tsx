'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard, Bot, Wallet, Calculator, Package, Gavel, ClipboardList, Handshake, Share2, Radar, Copy, Map, FileSignature, CreditCard, Star, BarChart3,
  Bell, User, Users, ShieldCheck, Receipt, Inbox, ScrollText, LogOut, Menu, X, PlusCircle, Store, ClipboardCheck, Crown,
} from 'lucide-react';
import Logo from './Logo';
import { api, useApi } from './api';
import { Badge, cx } from './ui';
import { VERIFY_STATUS } from '@/lib/constants';
import type { SessionUser } from '@/lib/auth';

type NavItem = { href: string; label: string; icon: any };
type NavGroup = { title?: string; items: NavItem[] };

const NAV: Record<string, NavGroup[]> = {
  entrepreneur: [
    { items: [{ href: '/panel', label: 'İcmal', icon: LayoutDashboard }, { href: '/panel/ai', label: 'AI köməkçi', icon: Bot }, { href: '/panel/maliyye', label: 'Maliyyə', icon: Wallet }, { href: '/panel/qiymet', label: 'Qiymət kalkulyatoru', icon: Calculator }, { href: '/panel/kataloq', label: 'Kataloq və anbar', icon: Package }] },
    { title: 'Satış', items: [{ href: '/panel/tenderler', label: 'Tenderlər', icon: Gavel }, { href: '/panel/sifarislerim', label: 'Sifarişlərim', icon: ClipboardList }] },
    { title: 'AI alətləri', items: [{ href: '/panel/terefdasliq', label: 'B2B tərəfdaşlıq', icon: Handshake }, { href: '/panel/resurslar', label: 'Resurs paylaşımı', icon: Share2 }, { href: '/panel/radar', label: 'Fürsət radarı', icon: Radar }, { href: '/panel/ekiz', label: 'Biznes əkizi', icon: Copy }, { href: '/panel/xerite', label: 'Tələbat xəritəsi', icon: Map }] },
    { title: 'Sənədlər', items: [{ href: '/panel/muqavileler', label: 'Müqavilələr', icon: FileSignature }, { href: '/panel/odenisler', label: 'Ödənişlər', icon: CreditCard }, { href: '/panel/reyler', label: 'Rəylər', icon: Star }, { href: '/panel/hesabatlar', label: 'Hesabatlar', icon: BarChart3 }] },
    { title: 'Hesab', items: [{ href: '/panel/bildirisler', label: 'Bildirişlər', icon: Bell }, { href: '/panel/profil', label: 'Profil', icon: User }] },
  ],
  customer: [
    { items: [{ href: '/panel', label: 'İcmal', icon: LayoutDashboard }, { href: '/panel/sifaris/yeni', label: 'Yeni sifariş', icon: PlusCircle }, { href: '/panel/sifarislerim', label: 'Sifarişlərim', icon: ClipboardList }, { href: '/market', label: 'Hashtag Market', icon: Store }] },
    { title: 'Sənədlər', items: [{ href: '/panel/muqavileler', label: 'Müqavilələr', icon: FileSignature }, { href: '/panel/odenisler', label: 'Ödənişlər', icon: CreditCard }, { href: '/panel/reyler', label: 'Rəylər', icon: Star }] },
    { title: 'Analitika', items: [{ href: '/panel/xerite', label: 'Tələbat xəritəsi', icon: Map }] },
    { title: 'Hesab', items: [{ href: '/panel/bildirisler', label: 'Bildirişlər', icon: Bell }, { href: '/panel/profil', label: 'Profil', icon: User }] },
  ],
  admin: [
    { items: [{ href: '/panel', label: 'İcmal', icon: LayoutDashboard }, { href: '/panel/admin/istifadeciler', label: 'İstifadəçilər', icon: Users }, { href: '/panel/admin/verifikasiya', label: 'Verifikasiya', icon: ShieldCheck }] },
    { title: 'Əməliyyatlar', items: [{ href: '/panel/admin/sifarisler', label: 'Sifarişlər', icon: ClipboardList }, { href: '/panel/admin/odenisler', label: 'Ödənişlər', icon: Receipt }, { href: '/panel/admin/keyfiyyet', label: 'Keyfiyyətə nəzarət', icon: ClipboardCheck }, { href: '/panel/admin/reyler', label: 'Rəy moderasiyası', icon: Star }] },
    { title: 'Analitika', items: [{ href: '/panel/xerite', label: 'Tələbat xəritəsi', icon: Map }, { href: '/panel/admin/muracietler', label: 'Müraciətlər', icon: Inbox }, { href: '/panel/admin/jurnal', label: 'Jurnal', icon: ScrollText }] },
    { title: 'Hesab', items: [{ href: '/panel/bildirisler', label: 'Bildirişlər', icon: Bell }] },
  ],
};
const MOBILE: Record<string, NavItem[]> = {
  entrepreneur: [{ href: '/panel', label: 'Əsas', icon: LayoutDashboard }, { href: '/panel/maliyye', label: 'Maliyyə', icon: Wallet }, { href: '/panel/ai', label: 'AI', icon: Bot }, { href: '/panel/sifarislerim', label: 'Sifarişlər', icon: ClipboardList }, { href: '/panel/profil', label: 'Profil', icon: User }],
  customer: [{ href: '/panel', label: 'Əsas', icon: LayoutDashboard }, { href: '/panel/sifarislerim', label: 'Sifarişlər', icon: ClipboardList }, { href: '/panel/sifaris/yeni', label: 'Yeni', icon: PlusCircle }, { href: '/panel/muqavileler', label: 'Müqavilə', icon: FileSignature }, { href: '/panel/profil', label: 'Profil', icon: User }],
  admin: [{ href: '/panel', label: 'Əsas', icon: LayoutDashboard }, { href: '/panel/admin/verifikasiya', label: 'Yoxlama', icon: ShieldCheck }, { href: '/panel/admin/sifarisler', label: 'Sifariş', icon: ClipboardList }, { href: '/panel/xerite', label: 'Xəritə', icon: Map }, { href: '/panel/bildirisler', label: 'Bildiriş', icon: Bell }],
};

function isActive(path: string, href: string) {
  return href === '/panel' ? path === '/panel' : path === href || path.startsWith(href + '/');
}

function NotificationBell() {
  const [open, setOpen] = useState(false);
  const { data, reload } = useApi<any>('/notifications');
  const ref = useRef<HTMLDivElement>(null);
  const path = usePathname();
  useEffect(() => {
    const t = setInterval(reload, 15000);
    return () => clearInterval(t);
  }, [reload]);
  useEffect(() => {
    reload();
    setOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);
  useEffect(() => {
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);
  const markAll = async () => {
    await api('/notifications', { method: 'PATCH', body: {} });
    reload();
  };
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(!open)} className="relative grid h-10 w-10 place-items-center rounded-xl hover:bg-brand-50" aria-label="Bildirişlər">
        <Bell className="h-5 w-5" />
        {!!data?.unread && <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] rounded-full bg-red-500 text-white text-[11px] font-bold grid place-items-center px-1">{data.unread > 9 ? '9+' : data.unread}</span>}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-[min(380px,calc(100vw-2rem))] card shadow-pop z-50 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-line">
            <p className="font-semibold">Bildirişlər</p>
            <button onClick={markAll} className="text-sm link">Hamısını oxunmuş et</button>
          </div>
          <div className="max-h-[420px] overflow-y-auto">
            {(data?.items ?? []).slice(0, 8).map((n: any) => (
              <Link key={n.id} href={n.link ?? '/panel/bildirisler'} onClick={() => api('/notifications', { method: 'PATCH', body: { id: n.id } })} className={cx('block px-4 py-3 border-b border-line/60 hover:bg-brand-50/60', !n.read && 'bg-brand-50/40')}>
                <p className="text-sm font-medium flex items-center gap-2">{!n.read && <span className="h-2 w-2 rounded-full bg-brand shrink-0" />}{n.title}</p>
                {n.body && <p className="text-xs text-ink-muted mt-0.5 line-clamp-2">{n.body}</p>}
              </Link>
            ))}
            {!data?.items?.length && <p className="p-6 text-center text-sm text-ink-muted">Bildiriş yoxdur</p>}
          </div>
          <Link href="/panel/bildirisler" className="block text-center text-sm font-medium text-brand py-2.5 hover:bg-brand-50">Hamısına bax</Link>
        </div>
      )}
    </div>
  );
}

export default function PanelShell({ user, children }: { user: SessionUser; children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [drawer, setDrawer] = useState(false);
  const groups = NAV[user.role];
  useEffect(() => setDrawer(false), [path]);
  const logout = async () => {
    await api('/auth/logout', { body: {} });
    router.push('/giris');
    router.refresh();
  };
  const v = VERIFY_STATUS[user.verification_status];
  const SideNav = (
    <nav className="flex flex-col gap-5" aria-label="Kabinet menyusu">
      {groups.map((g, gi) => (
        <div key={gi}>
          {g.title && <p className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">{g.title}</p>}
          <div className="flex flex-col gap-0.5">
            {g.items.map(({ href, label, icon: I }) => (
              <Link key={href} href={href} className={cx('flex items-center gap-3 rounded-xl px-3 py-2 text-[14.5px] font-medium transition', isActive(path, href) ? 'bg-brand text-white shadow-[0_6px_16px_-8px_rgba(20,81,186,.8)]' : 'text-ink-soft hover:bg-brand-50 hover:text-brand')}>
                <I className="h-[18px] w-[18px]" />{label}
              </Link>
            ))}
          </div>
        </div>
      ))}
    </nav>
  );
  return (
    <div className="min-h-screen bg-[#F7FAFF]">
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-64 flex-col bg-white border-r border-line">
        <div className="h-16 flex items-center px-5 border-b border-line"><Logo href="/" /></div>
        <div className="flex-1 overflow-y-auto px-3 py-5">{SideNav}</div>
        <div className="p-3 border-t border-line">
          <button onClick={logout} className="w-full flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-ink-soft hover:bg-red-50 hover:text-red-600"><LogOut className="h-[18px] w-[18px]" />Çıxış</button>
        </div>
      </aside>
      {drawer && (
        <div className="lg:hidden fixed inset-0 z-50">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setDrawer(false)} />
          <div className="absolute inset-y-0 left-0 w-72 bg-white p-4 overflow-y-auto">
            <div className="flex items-center justify-between mb-5"><Logo href="/" /><button onClick={() => setDrawer(false)} className="p-2" aria-label="Bağla"><X className="h-5 w-5" /></button></div>
            {SideNav}
            <button onClick={logout} className="mt-6 w-full flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"><LogOut className="h-[18px] w-[18px]" />Çıxış</button>
          </div>
        </div>
      )}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 h-16 bg-white/90 backdrop-blur border-b border-line flex items-center gap-3 px-4 sm:px-6">
          <button className="lg:hidden p-2 -ml-2 rounded-lg hover:bg-brand-50" onClick={() => setDrawer(true)} aria-label="Menyunu aç"><Menu className="h-5 w-5" /></button>
          <div className="lg:hidden"><Logo href="/panel" /></div>
          <div className="flex-1" />
          {user.role === 'entrepreneur' && user.plan === 'premium' && <Badge tone="amber" className="hidden sm:inline-flex"><Crown className="h-3 w-3" />Premium</Badge>}
          {user.role !== 'admin' && <span className="hidden sm:inline-flex"><Badge tone={v.tone}>{v.label}</Badge></span>}
          <NotificationBell />
          <Link href={user.role === 'admin' ? '/panel' : '/panel/profil'} className="flex items-center gap-2.5 rounded-xl pl-1 pr-3 py-1 hover:bg-brand-50">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-brand text-white font-semibold">{user.full_name[0]}</span>
            <span className="hidden md:block leading-tight">
              <span className="block text-sm font-semibold max-w-[180px] truncate">{user.full_name}</span>
              <span className="block text-xs text-ink-muted">{user.role === 'entrepreneur' ? 'Sahibkar' : user.role === 'customer' ? 'Sifarişçi' : 'Administrator'}{user.region_name ? ` · ${user.region_name}` : ''}</span>
            </span>
          </Link>
        </header>
        <main className="px-4 sm:px-6 lg:px-8 py-6 pb-28 lg:pb-10 max-w-[1400px]">{children}</main>
      </div>
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-line grid grid-cols-5 pb-[env(safe-area-inset-bottom)]" aria-label="Alt menyu">
        {MOBILE[user.role].map(({ href, label, icon: I }, i) => (
          <Link key={href} href={href} className={cx('flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-medium', isActive(path, href) ? 'text-brand' : 'text-ink-muted')}>
            {i === 2 && user.role === 'entrepreneur' ? <span className="-mt-6 grid h-12 w-12 place-items-center rounded-full bg-brand text-white shadow-pop"><I className="h-6 w-6" /></span> : <I className="h-5 w-5" />}
            {label}
          </Link>
        ))}
      </nav>
      {user.role === 'entrepreneur' && path !== '/panel/ai' && (
        <Link href="/panel/ai" className="hidden lg:flex fixed bottom-6 right-6 z-40 items-center gap-2 rounded-full bg-brand text-white pl-4 pr-5 h-12 shadow-pop hover:bg-brand-700" aria-label="AI köməkçini aç">
          <Bot className="h-5 w-5" /> AI köməkçi
        </Link>
      )}
    </div>
  );
}
