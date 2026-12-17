import type { Q } from '../db';
import { sha256 } from '../crypto';
import { fmtAZN, fmtDate } from '../constants';

// Müqavilə şablonu. Qeyd: şablon nümunədir, real istifadədən əvvəl hüquqşünas tərəfindən təsdiqlənməlidir.

export function contractHash(body: string) {
  return sha256(body);
}

export async function buildContractBody(query: Q, p: { orderId: number; allocationId: number; partyA: number; partyB: number; amount: number }) {
  const [a] = await query<any>('SELECT u.*, r.name AS region_name FROM users u LEFT JOIN regions r ON r.id=u.region_id WHERE u.id=$1', [p.partyA]);
  const [b] = await query<any>('SELECT u.*, r.name AS region_name FROM users u LEFT JOIN regions r ON r.id=u.region_id WHERE u.id=$1', [p.partyB]);
  const [al] = await query<any>(
    `SELECT a.*, oi.name AS item_name, oi.unit, o.title, o.deadline, o.quality_requirements, o.advance_pct, o.delivery_address
     FROM allocations a JOIN order_items oi ON oi.id=a.order_item_id JOIN orders o ON o.id=a.order_id WHERE a.id=$1`,
    [p.allocationId],
  );
  const due = al?.due_date ?? al?.deadline;
  return [
    `TƏDARÜK MÜQAVİLƏSİ`,
    ``,
    `Sifarişçi: ${a.company_name ?? a.full_name}, VÖEN ${a.voen ?? '—'}, hüquqi ünvan: ${a.legal_address ?? '—'}, səlahiyyətli şəxs: ${a.signatory ?? a.full_name}.`,
    `İcraçı: ${b.company_name ?? b.full_name}, VÖEN ${b.voen ?? '—'}, ünvan: ${b.address ?? '—'}, bank hesabı (IBAN): ${b.iban ?? '—'}.`,
    ``,
    `1. MÜQAVİLƏNİN PREDMETİ`,
    `1.1. İcraçı “${al?.title ?? ''}” sifarişi çərçivəsində ${al?.qty ?? ''} ${al?.unit ?? ''} “${al?.item_name ?? ''}” hazırlayıb Sifarişçiyə təhvil verməyi öhdəsinə götürür.`,
    `1.2. Keyfiyyət tələbləri: ${al?.quality_requirements || 'tərəflərin razılaşdırdığı nümunəyə uyğun'}.`,
    ``,
    `2. QİYMƏT VƏ ÖDƏNİŞ`,
    `2.1. Vahid qiymət: ${fmtAZN(al?.unit_price ?? 0, 2)}. Müqavilənin ümumi dəyəri: ${fmtAZN(p.amount, 2)}.`,
    `2.2. Sifarişçi ümumi məbləği Hashtag AI platformasının təhlükəsiz ödəniş hesabına yatırır. Vəsait keyfiyyət yoxlamasından və qəbul aktının imzalanmasından sonra İcraçıya köçürülür.`,
    `2.3. Platforma xidmət haqqı (3%) İcraçıya köçürülən məbləğdən tutulur.`,
    ``,
    `3. MÜDDƏT VƏ TƏHVİL`,
    `3.1. Təhvil tarixi: ${fmtDate(due)}. Təhvil ünvanı: ${al?.delivery_address ?? 'Sifarişçinin ünvanı'}.`,
    `3.2. Gecikmənin hər günü üçün İcraçı müqavilə dəyərinin 0,1%-i həcmində dəbbə ödəyir (ümumi məbləğin 10%-dən çox olmamaqla).`,
    ``,
    `4. KEYFİYYƏTƏ NƏZARƏT`,
    `4.1. Sifarişçi təhvil zamanı nümunə üzrə yoxlama aparır. Uyğunsuzluq aşkarlandıqda İcraçı 3 iş günü ərzində düzəliş edir.`,
    ``,
    `5. MÜBAHİSƏLƏR`,
    `5.1. Mübahisələr ilk növbədə platformanın mübahisə prosesi vasitəsilə, razılıq əldə olunmadıqda Azərbaycan Respublikasının qanunvericiliyinə uyğun həll edilir.`,
    ``,
    `6. YEKUN MÜDDƏALAR`,
    `6.1. Müqavilə tərəflərin elektron imzası ilə qüvvəyə minir. Sənədin dəyişməzliyi SHA-256 heş ilə təmin olunur.`,
  ].join('\n');
}
