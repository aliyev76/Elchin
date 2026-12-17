import Link from 'next/link';
import Logo from './Logo';
export default function PublicFooter() {
  return (
    <footer className="bg-brand-50 border-t border-line mt-20">
      <div className="container-x py-12 grid gap-8 md:grid-cols-4">
        <div className="md:col-span-1">
          <Logo />
          <p className="text-sm text-ink-muted mt-3 leading-relaxed">Biznesini sən qur, idarə etməyə Hashtag kömək etsin! Özünüməşğul şəxslər və mikro sahibkarlar üçün AI köməkçi.</p>
        </div>
        <div>
          <p className="font-semibold mb-3">Platforma</p>
          <ul className="space-y-2 text-sm text-ink-soft">
            <li><Link href="/#funksiyalar" className="hover:text-brand">Funksiyalar</Link></li>
            <li><Link href="/market" className="hover:text-brand">Hashtag Market</Link></li>
            <li><Link href="/sifarisler" className="hover:text-brand">Sifarişlər və tenderlər</Link></li>
            <li><Link href="/xerite" className="hover:text-brand">Tələbat xəritəsi</Link></li>
          </ul>
        </div>
        <div>
          <p className="font-semibold mb-3">Hesab</p>
          <ul className="space-y-2 text-sm text-ink-soft">
            <li><Link href="/qeydiyyat" className="hover:text-brand">Qeydiyyat</Link></li>
            <li><Link href="/giris" className="hover:text-brand">Daxil ol</Link></li>
            <li><Link href="/#qiymetler" className="hover:text-brand">Qiymətlər</Link></li>
            <li><Link href="/#elaqe" className="hover:text-brand">Əlaqə</Link></li>
          </ul>
        </div>
        <div>
          <p className="font-semibold mb-3">Əlaqə</p>
          <ul className="space-y-2 text-sm text-ink-soft">
            <li>info@hashtag.az</li>
            <li>+994 12 000 00 00</li>
            <li>Bakı, Azərbaycan</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line">
        <div className="container-x py-5 flex flex-col sm:flex-row gap-2 justify-between text-xs text-ink-muted">
          <span>© {new Date().getFullYear()} Hashtag AI. İdeaton prototipi — bütün demo məlumatlar sintetikdir.</span>
          <span>Məxfilik siyasəti · İstifadə şərtləri · Ödəniş qaydaları</span>
        </div>
      </div>
    </footer>
  );
}
