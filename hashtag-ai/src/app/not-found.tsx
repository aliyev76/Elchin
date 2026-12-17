import Link from 'next/link';
export default function NotFound() {
  return (
    <div className="min-h-[70vh] grid place-items-center px-4 text-center">
      <div>
        <p className="text-7xl font-extrabold text-brand">404</p>
        <h1 className="text-2xl font-bold mt-3">Səhifə tapılmadı</h1>
        <p className="text-ink-muted mt-2">Axtardığınız səhifə mövcud deyil və ya köçürülüb.</p>
        <Link href="/" className="inline-flex mt-6 h-11 items-center rounded-xl bg-brand px-5 font-semibold text-white">Ana səhifəyə qayıt</Link>
      </div>
    </div>
  );
}
