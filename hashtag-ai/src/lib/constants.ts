// Client və server tərəfindən paylaşılan sabitlər

export const SECTORS = [
  { key: 'sirniyyat', name: 'Şirniyyat istehsalı', icon: 'Cake' },
  { key: 'aricilik', name: 'Arıçılıq', icon: 'Hexagon' },
  { key: 'derzilik', name: 'Dərzilik', icon: 'Scissors' },
  { key: 'qablasdirma', name: 'Qablaşdırma', icon: 'Package' },
  { key: 'senetkarliq', name: 'Sənətkarlıq və suvenir', icon: 'Palette' },
  { key: 'meyve-qurutma', name: 'Meyvə qurutma', icon: 'Apple' },
  { key: 'sud-mehsullari', name: 'Süd məhsulları', icon: 'Milk' },
  { key: 'istixana', name: 'İstixana və tərəvəz', icon: 'Sprout' },
  { key: 'xalcaciliq', name: 'Xalçaçılıq', icon: 'Grid3x3' },
  { key: 'fotoqrafiya', name: 'Fotoqrafiya', icon: 'Camera' },
  { key: 'dekorasiya', name: 'Dekorasiya', icon: 'Sparkles' },
  { key: 'catdirilma', name: 'Çatdırılma', icon: 'Truck' },
  { key: 'usta', name: 'Usta xidmətləri', icon: 'Wrench' },
] as const;

export type SectorKey = (typeof SECTORS)[number]['key'];
export const sectorName = (k?: string | null) => SECTORS.find((s) => s.key === k)?.name ?? k ?? '—';

// Məhsul açarları: B2B uyğunlaşdırma və qiymət analitikası üçün normallaşdırılmış adlar
export const ITEM_KEYS: Record<string, string[]> = {
  bal: ['bal'],
  'şəkər': ['şəkər', 'seker', 'şəkər tozu'],
  un: ['un'],
  qoz: ['qoz', 'fındıq', 'findiq', 'badam'],
  'kərə yağı': ['kərə yağı', 'yağ', 'kere yagi'],
  yumurta: ['yumurta'],
  'süd': ['süd', 'sud'],
  pendir: ['pendir'],
  'parça': ['parça', 'parca'],
  qutu: ['qutu', 'qablaşdırma', 'karton'],
  paxlava: ['paxlava', 'şəkərbura', 'şəkərbura', 'şorqoğal', 'şirniyyat', 'qoğal', 'şirniyyat dəsti'],
  'quru meyvə': ['quru meyvə', 'qurudulmuş', 'alça qurusu', 'ərik qurusu'],
  suvenir: ['suvenir', 'kəlağayı', 'mis', 'saxsı'],
  'tikiş xidməti': ['tikiş', 'şalvar', 'paltar', 'forma', 'köynək'],
  pomidor: ['pomidor'],
  xiyar: ['xiyar'],
  'xalça': ['xalça', 'kilim'],
  'foto xidməti': ['foto', 'fotoçəkiliş'],
  'çatdırılma xidməti': ['çatdırılma', 'logistika', 'kuryer'],
};

export function detectItemKey(text: string): string | null {
  const t = text.toLocaleLowerCase('az');
  let best: { key: string; len: number } | null = null;
  for (const [key, words] of Object.entries(ITEM_KEYS)) {
    for (const w of words) {
      const re = new RegExp(`(^|[^a-zəğıöşüç])${w}`, 'i');
      if (re.test(t) && (!best || w.length > best.len)) best = { key, len: w.length };
    }
  }
  return best?.key ?? null;
}

export const ORDER_STATUS: Record<string, { label: string; tone: Tone }> = {
  draft: { label: 'Qaralama', tone: 'gray' },
  open: { label: 'Təkliflər qəbul edilir', tone: 'blue' },
  allocated: { label: 'İcraçılar seçilib', tone: 'blue' },
  contracting: { label: 'Müqavilə imzalanır', tone: 'amber' },
  awaiting_payment: { label: 'Ödəniş gözlənilir', tone: 'amber' },
  in_progress: { label: 'İcrada', tone: 'blue' },
  delivered: { label: 'Təhvil verilib', tone: 'violet' },
  completed: { label: 'Tamamlanıb', tone: 'green' },
  cancelled: { label: 'Ləğv edilib', tone: 'red' },
  disputed: { label: 'Mübahisəli', tone: 'red' },
};

export const ALLOC_STATUS: Record<string, { label: string; tone: Tone }> = {
  invited: { label: 'Dəvət göndərilib', tone: 'amber' },
  accepted: { label: 'Qəbul edilib', tone: 'blue' },
  declined: { label: 'İmtina edilib', tone: 'red' },
  in_progress: { label: 'İcrada', tone: 'blue' },
  delivered: { label: 'Təhvil verilib', tone: 'violet' },
  rework: { label: 'Düzəliş tələb olunur', tone: 'red' },
  completed: { label: 'Tamamlanıb', tone: 'green' },
  cancelled: { label: 'Ləğv edilib', tone: 'gray' },
};

export const CONTRACT_STATUS: Record<string, { label: string; tone: Tone }> = {
  draft: { label: 'Qaralama', tone: 'gray' },
  sent: { label: 'İmza gözləyir', tone: 'amber' },
  signed_a: { label: 'Sifarişçi imzalayıb', tone: 'blue' },
  signed_b: { label: 'İcraçı imzalayıb', tone: 'blue' },
  signed: { label: 'İmzalanıb', tone: 'green' },
  cancelled: { label: 'Ləğv edilib', tone: 'red' },
};

export const PAYMENT_STATUS: Record<string, { label: string; tone: Tone }> = {
  pending: { label: 'Gözləyir', tone: 'amber' },
  held: { label: 'Təhlükəsiz hesabda', tone: 'blue' },
  released: { label: 'Köçürülüb', tone: 'green' },
  paid: { label: 'Ödənilib', tone: 'green' },
  refunded: { label: 'Geri qaytarılıb', tone: 'gray' },
  failed: { label: 'Uğursuz', tone: 'red' },
  frozen: { label: 'Dondurulub', tone: 'red' },
};

export const VERIFY_STATUS: Record<string, { label: string; tone: Tone }> = {
  unverified: { label: 'Yoxlanılmayıb', tone: 'gray' },
  pending: { label: 'Yoxlanılır', tone: 'amber' },
  verified: { label: 'Təsdiqlənib', tone: 'blue' },
  rejected: { label: 'Düzəliş tələb olunur', tone: 'red' },
};

export type Tone = 'blue' | 'green' | 'amber' | 'red' | 'gray' | 'violet';

export const COMMISSION_RATE = 0.03; // Market və sifarişlər üzrə 3% (2–5% diapazonunda)
export const PREMIUM_PRICE = 5.99;

export const EXPENSE_CATEGORIES = ['Xammal', 'Qablaşdırma', 'Nəqliyyat', 'Kommunal', 'İcarə', 'Avadanlıq', 'Reklam', 'Əmək haqqı', 'Vergi', 'Digər'];
export const INCOME_CATEGORIES = ['Satış', 'Sifariş', 'Xidmət', 'Digər'];

function groupNum(v: number, digits: number) {
  const neg = v < 0;
  const fixed = Math.abs(v).toFixed(digits);
  const [int, frac] = fixed.split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
  return (neg ? '−' : '') + grouped + (frac && Number(frac) !== 0 ? ',' + frac : digits > 0 && frac ? ',' + frac : '');
}
export const fmtAZN = (n: number | string | null | undefined, digits = 0) => groupNum(Number(n ?? 0), digits) + '\u00a0₼';
export const fmtNum = (n: number | string | null | undefined, digits = 0) => {
  const v = Number(n ?? 0);
  return groupNum(v, Number.isInteger(v) ? 0 : digits);
};
export const fmtDate = (d: string | Date | null | undefined) => {
  if (!d) return '—';
  const x = new Date(d);
  const m = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avq', 'sen', 'okt', 'noy', 'dek'];
  return `${x.getDate()} ${m[x.getMonth()]} ${x.getFullYear()}`;
};
