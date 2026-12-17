import Link from 'next/link';
import { BadgeCheck, MapPin, Star, Cake, Hexagon, Scissors, Package, Palette, Apple, Milk, Sprout, Grid3x3, Camera, Sparkles, Truck, Wrench } from 'lucide-react';
import { fmtAZN, sectorName } from '@/lib/constants';

const ICONS: Record<string, any> = { sirniyyat: Cake, aricilik: Hexagon, derzilik: Scissors, qablasdirma: Package, senetkarliq: Palette, 'meyve-qurutma': Apple, 'sud-mehsullari': Milk, istixana: Sprout, xalcaciliq: Grid3x3, fotoqrafiya: Camera, dekorasiya: Sparkles, catdirilma: Truck, usta: Wrench };
const TINT: Record<string, string> = { sirniyyat: 'from-amber-50 to-orange-100 text-amber-600', aricilik: 'from-yellow-50 to-amber-100 text-amber-600', derzilik: 'from-violet-50 to-indigo-100 text-indigo-600', qablasdirma: 'from-stone-50 to-stone-100 text-stone-600', senetkarliq: 'from-rose-50 to-rose-100 text-rose-600', 'meyve-qurutma': 'from-orange-50 to-red-100 text-red-500', 'sud-mehsullari': 'from-sky-50 to-blue-100 text-sky-600', istixana: 'from-emerald-50 to-green-100 text-emerald-600', xalcaciliq: 'from-red-50 to-rose-100 text-red-600', fotoqrafiya: 'from-slate-50 to-slate-200 text-slate-600', dekorasiya: 'from-pink-50 to-fuchsia-100 text-fuchsia-600', catdirilma: 'from-blue-50 to-brand-100 text-brand', usta: 'from-zinc-50 to-zinc-200 text-zinc-600' };
export const SectorIcon = ({ sector, className }: { sector: string; className?: string }) => { const I = ICONS[sector] ?? Package; return <I className={className} />; };

export default function ProductCard({ p }: { p: any }) {
  return (
    <Link href={`/market/${p.id}`} className="card overflow-hidden group hover:shadow-pop hover:border-brand/40 transition flex flex-col">
      <div className={`h-32 bg-gradient-to-br ${TINT[p.category] ?? 'from-brand-50 to-brand-100 text-brand'} grid place-items-center`}>
        <SectorIcon sector={p.category} className="h-12 w-12 opacity-80 group-hover:scale-110 transition" />
      </div>
      <div className="p-4 flex flex-col flex-1">
        <p className="text-xs text-ink-muted">{sectorName(p.category)}</p>
        <p className="font-semibold mt-0.5 line-clamp-2">{p.name}</p>
        <p className="text-sm text-ink-muted mt-1 flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{p.region}</p>
        <div className="mt-auto pt-3 flex items-end justify-between">
          <div><span className="text-lg font-bold">{fmtAZN(p.price, 2)}</span><span className="text-sm text-ink-muted"> / {p.unit}</span></div>
          <span className="text-sm flex items-center gap-1"><Star className="h-4 w-4 fill-amber-400 text-amber-400" />{Number(p.rating_avg).toFixed(1)}</span>
        </div>
        <p className="text-xs text-ink-soft mt-2 flex items-center gap-1 truncate">{p.verification_status === 'verified' && <BadgeCheck className="h-4 w-4 text-brand shrink-0" />}{p.owner_name}</p>
      </div>
    </Link>
  );
}
