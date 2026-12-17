import { q, one } from '../db';
import { detectItemKey, fmtAZN, sectorName } from '../constants';
import { b2bMatches, financeSummary, forecast } from '../engine/analytics';

// ============================================================================
// AI biznes köməkçisi.
// - Real rejim: AI_PROVIDER=anthropic|openai və AI_API_KEY təyin olunduqda böyük dil modeli istifadə olunur.
// - Demo rejim: Azərbaycan dilində qaydalar əsaslı mətn təhlili (niyyət + rəqəm + vahid + məhsul) — açarsız tam işləyir.
// Hər iki rejimdə maliyyə qeydləri istifadəçi təsdiqləmədən yazılmır və hesablamalar ayrıca modulda aparılır.
// ============================================================================

export type TxDraft = { type: 'income' | 'expense'; amount: number; qty: number | null; unit: string | null; item: string | null; item_key: string | null; category: string; description: string };
export type AiAction = { type: 'record_transaction'; data: TxDraft } | { type: 'link'; href: string; label: string };
export type AiReply = { reply: string; action?: AiAction; suggestions?: string[]; mode: 'demo' | 'llm' };

export const aiMode = () => (process.env.AI_API_KEY && process.env.AI_PROVIDER && process.env.AI_PROVIDER !== 'demo' ? 'llm' : 'demo');

export async function llm(system: string, messages: { role: 'user' | 'assistant'; content: string }[], maxTokens = 700): Promise<string | null> {
  const provider = process.env.AI_PROVIDER;
  const key = process.env.AI_API_KEY;
  if (!key || !provider || provider === 'demo') return null;
  try {
    if (provider === 'anthropic') {
      const r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({ model: process.env.AI_MODEL || 'claude-sonnet-5-5', max_tokens: maxTokens, system, messages }),
      });
      const j = await r.json();
      return j?.content?.[0]?.text ?? null;
    }
    if (provider === 'openai') {
      const r = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
        body: JSON.stringify({ model: process.env.AI_MODEL || 'gpt-4o-mini', max_tokens: maxTokens, messages: [{ role: 'system', content: system }, ...messages] }),
      });
      const j = await r.json();
      return j?.choices?.[0]?.message?.content ?? null;
    }
  } catch (e) {
    console.error('AI provayder xətası', e);
  }
  return null;
}

// ---------------------------------------------------------------- Mətndən rəqəm və əməliyyat çıxarılması
const ONES: Record<string, number> = { bir: 1, iki: 2, 'üç': 3, 'dörd': 4, 'beş': 5, 'altı': 6, yeddi: 7, 'səkkiz': 8, doqquz: 9 };
const TENS: Record<string, number> = { on: 10, iyirmi: 20, otuz: 30, 'qırx': 40, 'əlli': 50, 'altmış': 60, 'yetmiş': 70, 'səksən': 80, 'doxsan': 90 };

export function wordsToDigits(text: string) {
  const tokens = text.split(/(\s+)/);
  const out: string[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const w = tokens[i].toLocaleLowerCase('az');
    const clean = w.replace(/[.,!?]$/, '');
    let val: number | null = null;
    if (clean === 'yüz') val = 100;
    if (TENS[clean] !== undefined) {
      val = TENS[clean];
      const next = tokens[i + 2]?.toLocaleLowerCase('az').replace(/[.,!?]$/, '');
      if (next && ONES[next] !== undefined) {
        val += ONES[next];
        i += 2;
      }
    } else if (ONES[clean] !== undefined) val = ONES[clean];
    out.push(val !== null ? String(val) : tokens[i]);
  }
  return out.join('');
}

const UNIT_MAP: Record<string, string> = { kq: 'kq', kilo: 'kq', kiloqram: 'kq', 'ədəd': 'ədəd', 'dənə': 'ədəd', qutu: 'qutu', litr: 'litr', l: 'litr', metr: 'metr', 'dəst': 'dəst', paket: 'paket', kisə: 'kisə' };
const NUM = '(\\d+(?:[.,]\\d+)?)';

export function parseTransaction(input: string): Partial<TxDraft> & { confidence: number; missing: string[] } {
  const text = wordsToDigits(input).toLocaleLowerCase('az');
  const income = /(satdım|satdıq|satmışam|satış etdim|sifarişi təhvil|pul gəldi|qazandım|ödəniş aldım|satdı)/.test(text);
  const expense = !income && /(aldım|almışam|alış|xərclədim|xərcim|ödədim|ödəmişəm|verdim|xərc)/.test(text);
  const type = income ? 'income' : expense ? 'expense' : undefined;
  const qm = text.match(new RegExp(`${NUM}\\s*(kq|kiloqram|kilo|ədəd|dənə|qutu|litr|l|metr|dəst|paket|kisə)(?![a-zəğıöşüç])`));
  const qty = qm ? parseFloat(qm[1].replace(',', '.')) : null;
  const unit = qm ? UNIT_MAP[qm[2]] : null;
  let unitPrice: number | null = null;
  let total: number | null = null;
  const moneyRe = new RegExp(`(kilosu|dənəsi|ədədi|hərəsi|biri|tanəsi|dəsti)?\\s*${NUM}\\s*(manat|azn|₼)(dan|dən|a|ə|lıq|lik)?`, 'g');
  let mm: RegExpExecArray | null;
  while ((mm = moneyRe.exec(text))) {
    const v = parseFloat(mm[2].replace(',', '.'));
    const before = text.slice(Math.max(0, mm.index - 12), mm.index);
    const isUnit = !!mm[1] || mm[4] === 'dan' || mm[4] === 'dən';
    const isTotal = /(cəmi|ümumi|hamısı|toplam)/.test(before);
    if (isUnit && !isTotal && qty) unitPrice = v;
    else total = v;
  }
  if (total === null && unitPrice === null) {
    const bare = text.match(new RegExp(`${NUM}\\s*(manat|azn|₼)`));
    if (bare) total = parseFloat(bare[1].replace(',', '.'));
  }
  const amount = total ?? (unitPrice !== null && qty ? Math.round(unitPrice * qty * 100) / 100 : null);
  const item_key = detectItemKey(text);
  let item: string | null = null;
  if (qm) {
    const after = text.slice((qm.index ?? 0) + qm[0].length).trim().split(/\s+/)[0];
    if (after && !/^(sat|al|xərc|ödə|\d)/.test(after)) item = after.replace(/[.,!?]$/, '');
  }
  if (!item && item_key) item = item_key;
  let category = type === 'income' ? 'Satış' : 'Digər';
  if (type === 'expense') {
    if (/(elektrik|qaz|su pulu|kommunal|işıq)/.test(text)) category = 'Kommunal';
    else if (/(benzin|taksi|yol|nəqliyyat|daşıma)/.test(text)) category = 'Nəqliyyat';
    else if (/(icarə|kirayə)/.test(text)) category = 'İcarə';
    else if (/(reklam|instagram|tanıtım)/.test(text)) category = 'Reklam';
    else if (item_key === 'qutu') category = 'Qablaşdırma';
    else if (item_key || qty) category = 'Xammal';
  }
  const missing: string[] = [];
  if (!type) missing.push('növ');
  if (amount === null) missing.push('məbləğ');
  const confidence = (type ? 0.4 : 0) + (amount !== null ? 0.4 : 0) + (item ? 0.1 : 0) + (qty ? 0.1 : 0);
  const cap = (s: string | null) => (s ? s.charAt(0).toLocaleUpperCase('az') + s.slice(1) : s);
  return { type, amount: amount ?? undefined, qty, unit, item: cap(item), item_key, category, description: input.trim(), confidence, missing };
}

// ---------------------------------------------------------------- Demo cavab mühərriki
async function demoReply(userId: number, message: string): Promise<AiReply> {
  const t = message.toLocaleLowerCase('az');
  const u = await one<any>('SELECT full_name, sector, role FROM users WHERE id=$1', [userId]);
  const first = (u?.full_name ?? '').split(' ')[0];
  const parsed = parseTransaction(message);

  // 1) Satış/xərc qeydi
  if (parsed.type && parsed.amount !== undefined) {
    const kind = parsed.type === 'income' ? 'satış' : 'xərc';
    const detail = parsed.qty && parsed.unit ? `${parsed.qty} ${parsed.unit}${parsed.item ? ' ' + parsed.item.toLocaleLowerCase('az') : ''}` : parsed.item ?? '';
    return {
      mode: 'demo',
      reply: `Başa düşdüm: ${detail ? detail + ' — ' : ''}${fmtAZN(parsed.amount, 2)} ${kind}. Kateqoriya: ${parsed.category}. Təsdiqləsəniz maliyyə uçotuna yazacağam.`,
      action: { type: 'record_transaction', data: { type: parsed.type, amount: parsed.amount, qty: parsed.qty ?? null, unit: parsed.unit ?? null, item: parsed.item ?? null, item_key: parsed.item_key ?? null, category: parsed.category ?? 'Digər', description: message.trim() } },
    };
  }
  if (parsed.type && parsed.amount === undefined) {
    return { mode: 'demo', reply: `${parsed.type === 'income' ? 'Satışı' : 'Xərci'} qeyd etmək üçün məbləği deyin. Məsələn: “4 kq bal satdım, kilosu 25 manatdan”.` };
  }
  // 2) Maliyyə vəziyyəti
  if (/(bu ay|qazanc|gəlir|mənfəət|xərcim|nə qədər|vəziyyət|balans)/.test(t)) {
    const s = await financeSummary(userId);
    const prev = s.series.length >= 2 ? s.series[s.series.length - 2] : null;
    const cmp = prev ? ` Keçən ay ümumilikdə ${fmtAZN(prev.profit)} qazanmışdınız.` : '';
    const topCat = s.by_category[0];
    return {
      mode: 'demo',
      reply: `Bu ay: satış ${fmtAZN(s.income)}, xərc ${fmtAZN(s.expense)}, xalis qazanc ${fmtAZN(s.profit)}.${s.target_pct !== null ? ` Aylıq hədəfin ${s.target_pct}%-nə çatmısınız.` : ''}${cmp}${topCat ? ` Ən böyük xərc maddəsi: ${topCat.category} (${fmtAZN(topCat.total)}).` : ''}`,
      action: { type: 'link', href: '/panel/maliyye', label: 'Maliyyə hesabatına bax' },
    };
  }
  // 3) Qiymət
  if (/(qiymət|neçəyə|neçə pula|baha|ucuz sat)/.test(t)) {
    const key = detectItemKey(t);
    const prod = await one<any>(`SELECT * FROM products WHERE owner_id=$1 AND ($2::text IS NULL OR item_key=$2) ORDER BY id LIMIT 1`, [userId, key]);
    if (prod) {
      const m = await one<any>(`SELECT count(*)::int AS n, percentile_cont(0.5) WITHIN GROUP (ORDER BY price) AS med, min(price) AS mn, max(price) AS mx FROM products WHERE item_key=$1 AND unit=$2 AND owner_id<>$3 AND is_active`, [prod.item_key, prod.unit, userId]);
      const med = Number(m?.med ?? 0);
      const diff = med ? Math.round((Number(prod.price) / med - 1) * 100) : 0;
      return {
        mode: 'demo',
        reply: `“${prod.name}” üçün qiymətiniz ${prod.price} ₼/${prod.unit}. Platformada ${m?.n ?? 0} satıcının median qiyməti ${med.toFixed(2)} ₼ (diapazon ${Number(m?.mn ?? 0)}–${Number(m?.mx ?? 0)} ₼). ${diff < -8 ? 'Qiymətiniz bazardan aşağıdır — maya dəyərini yoxlayın, ola bilsin ki, artırmaq mümkündür.' : diff > 12 ? 'Qiymətiniz bazardan yüksəkdir — keyfiyyət üstünlüyünüzü reklamda vurğulayın.' : 'Qiymətiniz bazar diapazonundadır.'} Dəqiq hesab üçün qiymət kalkulyatorundan istifadə edin.`,
        action: { type: 'link', href: '/panel/qiymet', label: 'Qiymət kalkulyatorunu aç' },
      };
    }
    return { mode: 'demo', reply: 'Qiyməti hesablamaq üçün xərclərinizi (xammal, vaxt, qablaşdırma) daxil edin — kalkulyator maya dəyərini və bazar ortasını göstərəcək.', action: { type: 'link', href: '/panel/qiymet', label: 'Qiymət kalkulyatoru' } };
  }
  // 4) Marketinq
  if (/(reklam|post|paylaşım|instagram|elan|marketinq|tanıt)/.test(t)) {
    const prod = await one<any>('SELECT * FROM products WHERE owner_id=$1 ORDER BY id LIMIT 1', [userId]);
    return { mode: 'demo', reply: prod ? marketingTemplate(prod, u, 'instagram', 'isti') : 'Əvvəlcə kataloqa məhsul əlavə edin — sonra onun üçün reklam mətni hazırlayım.', action: { type: 'link', href: '/panel/kataloq', label: 'Marketinq alətləri' } };
  }
  // 5) Proqnoz
  if (/(proqnoz|gələn ay|növbəti ay|tələbat|mövsüm)/.test(t)) {
    const f = await forecast(userId);
    return { mode: 'demo', reply: `Növbəti 3 ay üçün satış proqnozu: ${f.months.map((m) => `${m.month} — ${fmtAZN(m.income)} (${m.note.toLocaleLowerCase('az')})`).join('; ')}. Əsas: ${f.basis}. Etibarlılıq: ${f.confidence}.` };
  }
  // 6) Anbar
  if (/(anbar|ehtiyat|qalıq|tükən|xammal)/.test(t)) {
    const low = await q<any>('SELECT name, qty, unit, min_qty FROM inventory WHERE user_id=$1 AND qty < min_qty', [userId]);
    return { mode: 'demo', reply: low.length ? `Minimum həddən aşağı olan ehtiyatlar: ${low.map((l) => `${l.name} — ${l.qty} ${l.unit} (minimum ${l.min_qty})`).join(', ')}. Tərəfdaşlıq bölməsində daha ucuz təchizatçılar var.` : 'Bütün ehtiyatlar normal səviyyədədir.', action: { type: 'link', href: '/panel/kataloq', label: 'Anbara keç' } };
  }
  // 7) Təchizatçı / qənaət
  if (/(təchizatçı|qənaət|ucuz|tərəfdaş)/.test(t)) {
    const m = await b2bMatches(userId);
    const s = m.suppliers[0];
    return { mode: 'demo', reply: s ? s.message : 'Hazırda daha sərfəli təchizatçı tapılmadı. Xərclərinizi məhsul adı ilə qeyd etdikcə AI müqayisə aparacaq.', action: { type: 'link', href: '/panel/terefdasliq', label: 'B2B təkliflərinə bax' } };
  }
  // 8) Sifariş / tender
  if (/(sifariş|tender|müştəri tap|iş var)/.test(t)) {
    const r = await q<any>(`SELECT o.id, o.title FROM orders o WHERE o.status='open' AND EXISTS (SELECT 1 FROM order_items oi WHERE oi.order_id=o.id AND oi.category=$1) LIMIT 3`, [u?.sector]);
    return { mode: 'demo', reply: r.length ? `Sahənizə uyğun ${r.length} açıq sifariş var: ${r.map((x) => `“${x.title}”`).join(', ')}.` : 'Hazırda sahənizə uyğun açıq sifariş yoxdur. Fürsət radarını yoxlayın.', action: { type: 'link', href: '/panel/tenderler', label: 'Tenderlərə bax' } };
  }
  return {
    mode: 'demo',
    reply: `Salam${first ? ', ' + first : ''}! Mən sizin biznes köməkçinizəm. Satış və xərcləri danışaraq qeyd edə, qazancınızı hesablaya, qiymət təklif edə, reklam mətni yaza və növbəti ayın tələbatını proqnozlaşdıra bilərəm.`,
    suggestions: ['4 kq paxlava satdım, kilosu 18 manatdan', 'Bu ay qazancım nə qədərdir?', 'Paxlavanın qiyməti düzgündürmü?', 'Gələn ay üçün proqnoz', 'Instagram üçün reklam yaz'],
  };
}

export async function assistantReply(userId: number, message: string, history: { role: 'user' | 'assistant'; content: string }[] = []): Promise<AiReply> {
  if (aiMode() === 'llm') {
    const s = await financeSummary(userId);
    const products = await q<any>('SELECT name, price, unit FROM products WHERE owner_id=$1 LIMIT 10', [userId]);
    const u = await one<any>('SELECT full_name, sector FROM users WHERE id=$1', [userId]);
    const system = `Sən Hashtag AI — Azərbaycandakı mikro sahibkarlar üçün biznes köməkçisisən. Həmişə sadə Azərbaycan dilində, qısa və konkret rəqəmlərlə cavab ver.
İstifadəçi: ${u?.full_name}, sahə: ${sectorName(u?.sector)}. Bu ay: satış ${s.income} AZN, xərc ${s.expense} AZN, qazanc ${s.profit} AZN. Məhsullar: ${products.map((p) => `${p.name} ${p.price} AZN/${p.unit}`).join('; ')}.
Əgər istifadəçi satış və ya xərc bildirirsə, onu yazma — yalnız təsdiq üçün təklif et. Cavabı YALNIZ bu JSON formatında qaytar:
{"reply":"...","transaction":null | {"type":"income|expense","amount":number,"qty":number|null,"unit":string|null,"item":string|null,"category":string}}`;
    const text = await llm(system, [...history.slice(-6), { role: 'user', content: message }]);
    if (text) {
      try {
        const j = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
        const tr = j.transaction;
        // Hesablama yoxlaması: məbləğ ayrıca qaydalar mühərriki ilə müqayisə olunur
        const check = parseTransaction(message);
        const action: AiAction | undefined = tr && Number(tr.amount) > 0
          ? { type: 'record_transaction', data: { type: tr.type === 'income' ? 'income' : 'expense', amount: check.amount ?? Number(tr.amount), qty: tr.qty ?? null, unit: tr.unit ?? null, item: tr.item ?? null, item_key: detectItemKey(`${tr.item ?? ''} ${message}`), category: tr.category || 'Digər', description: message } }
          : undefined;
        return { mode: 'llm', reply: String(j.reply ?? ''), action };
      } catch {
        return { mode: 'llm', reply: text };
      }
    }
  }
  return demoReply(userId, message);
}

// ---------------------------------------------------------------- Marketinq və kommersiya təklifi
export function marketingTemplate(p: any, u: any, channel: string, tone: string) {
  const name = p.name;
  const price = `${p.price} ₼/${p.unit}`;
  const loc = u?.region_name ?? '';
  const by: Record<string, string> = {
    instagram: `✨ ${name} — ${tone === 'rəsmi' ? 'keyfiyyətli yerli istehsal' : 'əl ilə, sevgi ilə hazırlanır'}!\n\n${p.description ?? ''}\n\n📍 ${loc}${loc ? ' · ' : ''}💰 ${price}\n🚚 Sifariş üçün WhatsApp-a yazın.\n\n#${name.replace(/\s+/g, '')} #yerliistehsal #hashtagAI #azərbaycan`,
    whatsapp: `Salam! 🙂 ${name} hazırdır. ${p.description ?? ''} Qiymət: ${price}. Bayram üçün əvvəlcədən sifariş verənlərə çatdırılma pulsuzdur. Sifariş üçün bu mesaja cavab yazın.`,
    elan: `${name}. ${p.description ?? ''} Qiymət: ${price}. Minimum sifariş: ${p.min_order ?? 1} ${p.unit}. Ünvan: ${loc}. Topdan alışda endirim.`,
  };
  return by[channel] ?? by.instagram;
}

export async function generateMarketing(userId: number, productId: number, channel: string, tone: string) {
  const p = await one<any>('SELECT p.*, r.name AS region_name FROM products p JOIN users u ON u.id=p.owner_id LEFT JOIN regions r ON r.id=u.region_id WHERE p.id=$1 AND p.owner_id=$2', [productId, userId]);
  if (!p) return null;
  if (aiMode() === 'llm') {
    const t = await llm('Sən Azərbaycan dilində qısa, səmimi reklam mətnləri yazan marketoloqsan. Yalnız mətni qaytar.', [{ role: 'user', content: `Məhsul: ${p.name}. Təsvir: ${p.description}. Qiymət: ${p.price} AZN/${p.unit}. Kanal: ${channel}. Ton: ${tone}. Yer: ${p.region_name}.` }], 400);
    if (t) return { text: t.trim(), mode: 'llm' };
  }
  return { text: marketingTemplate(p, { region_name: p.region_name }, channel, tone), mode: 'demo' };
}

export async function generateOffer(userId: number, opp: { title: string; description?: string; region?: string; value?: number | null }) {
  const u = await one<any>('SELECT u.*, r.name AS region_name FROM users u LEFT JOIN regions r ON r.id=u.region_id WHERE u.id=$1', [userId]);
  const prods = await q<any>('SELECT name, price, unit, monthly_capacity FROM products WHERE owner_id=$1 AND is_active LIMIT 4', [userId]);
  if (aiMode() === 'llm') {
    const t = await llm('Sən Azərbaycan dilində qısa, peşəkar kommersiya təklifləri yazırsan. Yalnız təklif mətnini qaytar.', [{ role: 'user', content: `Fürsət: ${opp.title}. ${opp.description}. Sahibkar: ${u.full_name}, ${sectorName(u.sector)}, ${u.region_name}. Məhsullar: ${prods.map((p) => `${p.name} ${p.price} AZN/${p.unit}`).join('; ')}. Reytinq ${u.rating_avg}.` }], 600);
    if (t) return { text: t.trim(), mode: 'llm' };
  }
  const text = `KOMMERSİYA TƏKLİFİ

Hörmətli tərəfdaş,

“${opp.title}” ilə bağlı əməkdaşlıq təklif edirik. ${u.full_name} ${u.region_name} rayonunda ${sectorName(u.sector).toLocaleLowerCase('az')} sahəsində fəaliyyət göstərən, Hashtag AI platformasında təsdiqlənmiş sahibkardır (reytinq ${Number(u.rating_avg).toFixed(1)}/5, ${u.rating_count} rəy).

Təklif etdiyimiz məhsul və xidmətlər:
${prods.map((p) => `• ${p.name} — ${p.price} ₼/${p.unit}${p.monthly_capacity ? ` (aylıq güc: ${p.monthly_capacity} ${p.unit})` : ''}`).join('\n')}

Üstünlüklərimiz: yerli istehsal, vaxtında çatdırılma (${Math.round(Number(u.on_time_rate) * 100)}% vaxtında icra), platforma vasitəsilə təhlükəsiz ödəniş və elektron müqavilə.

Əlaqə: ${u.phone ?? ''} · ${u.email}
Hörmətlə, ${u.full_name}`;
  return { text, mode: 'demo' };
}
