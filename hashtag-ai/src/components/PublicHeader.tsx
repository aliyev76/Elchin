'use client';
import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X } from 'lucide-react';
import Logo from './Logo';
import { Button, cx } from './ui';

const NAV = [
  { href: '/#funksiyalar', label: 'Funksiyalar' },
  { href: '/market', label: 'Hashtag Market' },
  { href: '/sifarisler', label: 'Sifarişlər' },
  { href: '/xerite', label: 'Tələbat xəritəsi' },
  { href: '/#qiymetler', label: 'Qiymətlər' },
  { href: '/#elaqe', label: 'Əlaqə' },
];

export default function PublicHeader({ loggedIn }: { loggedIn: boolean }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  return (
    <header className="sticky top-0 z-40 bg-white/90 backdrop-blur border-b border-line">
      <div className="container-x flex h-16 items-center justify-between gap-4">
        <Logo />
        <nav className="hidden lg:flex items-center gap-1" aria-label="Əsas menyu">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className={cx('px-3 py-2 rounded-lg text-[15px] font-medium transition', path === n.href ? 'text-brand bg-brand-50' : 'text-ink-soft hover:text-brand')}>{n.label}</Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <span className="hidden md:inline-flex rounded-lg border border-line text-xs font-semibold overflow-hidden" aria-label="Dil seçimi">
            <span className="px-2 py-1 bg-brand text-white">AZ</span>
            <span className="px-2 py-1 text-ink-muted" title="Tezliklə">EN</span>
            <span className="px-2 py-1 text-ink-muted" title="Tezliklə">RU</span>
          </span>
          {loggedIn ? (
            <Button href="/panel" size="sm">Kabinetim</Button>
          ) : (
            <>
              <Link href="/giris" className="hidden sm:inline px-3 py-2 text-[15px] font-medium text-ink-soft hover:text-brand">Daxil ol</Link>
              <Button href="/qeydiyyat" size="sm">Pulsuz başla</Button>
            </>
          )}
          <button className="lg:hidden p-2 rounded-lg hover:bg-brand-50" onClick={() => setOpen(!open)} aria-label="Menyunu aç" aria-expanded={open}>
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>
      {open && (
        <nav className="lg:hidden border-t border-line bg-white px-4 py-3 flex flex-col" aria-label="Mobil menyu">
          {NAV.map((n) => <Link key={n.href} href={n.href} onClick={() => setOpen(false)} className="py-3 text-[15px] font-medium border-b border-line/60 last:border-0">{n.label}</Link>)}
          {!loggedIn && <Link href="/giris" className="py-3 text-[15px] font-medium text-brand">Daxil ol</Link>}
        </nav>
      )}
    </header>
  );
}
