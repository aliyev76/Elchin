import Link from 'next/link';
export default function Logo({ href = '/', light = false }: { href?: string; light?: boolean }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5 font-bold tracking-tight" aria-label="Hashtag AI — ana səhifə">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand text-white shadow-[0_6px_16px_-6px_rgba(20,81,186,.7)]">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M9 4 7.5 20M16.5 4 15 20M4.5 9h16M3.5 15h16" /></svg>
      </span>
      <span className={light ? 'text-white text-lg' : 'text-ink text-lg'}>Hashtag<span className="text-brand"> AI</span></span>
    </Link>
  );
}
