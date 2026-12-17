import { q, one } from '../db';
import { ApiError } from '../http';
import { notify } from '../notify';
import { otpCode, sha256 } from '../crypto';
import { payments, isDemo } from '../integrations';
import { buildContractBody, contractHash } from './contracts';
import { COMMISSION_RATE } from '../constants';

// Sifarişin həyat dövrü: dəvət → qəbul → müqavilə → ödəniş (təhlükəsiz hesab) → icra → keyfiyyət yoxlaması → ödənişin köçürülməsi → rəy.

async function getOrder(id: number) {
  const o = await one<any>('SELECT * FROM orders WHERE id=$1', [id]);
  if (!o) throw new ApiError(404, 'Sifariş tapılmadı');
  return o;
}
async function getAlloc(id: number) {
  const a = await one<any>(`SELECT a.*, o.customer_id, o.title, o.status AS order_status, oi.name AS item_name, oi.unit FROM allocations a JOIN orders o ON o.id=a.order_id JOIN order_items oi ON oi.id=a.order_item_id WHERE a.id=$1`, [id]);
  if (!a) throw new ApiError(404, 'Pay tapılmadı');
  return a;
}

/** Bütün maddələr tam həcmdə qəbul olunubsa, müqavilələri yaradır. */
export async function maybeStartContracting(orderId: number) {
  const items = await q<any>(
    `SELECT oi.id, oi.qty, COALESCE(sum(a.qty) FILTER (WHERE a.status='accepted'),0)::int AS acc, COALESCE(sum(a.qty) FILTER (WHERE a.status='invited'),0)::int AS inv
     FROM order_items oi LEFT JOIN allocations a ON a.order_item_id=oi.id WHERE oi.order_id=$1 GROUP BY oi.id`, [orderId]);
  const ready = items.length > 0 && items.every((i) => i.acc >= i.qty && i.inv === 0);
  if (!ready) return false;
  const order = await getOrder(orderId);
  const accepted = await q<any>(`SELECT a.* FROM allocations a WHERE a.order_id=$1 AND a.status='accepted' AND NOT EXISTS (SELECT 1 FROM contracts c WHERE c.allocation_id=a.id AND c.status<>'cancelled')`, [orderId]);
  for (const a of accepted) {
    const body = await buildContractBody(q, { orderId, allocationId: a.id, partyA: order.customer_id, partyB: a.entrepreneur_id, amount: Number(a.amount) });
    const number = `HS-${new Date().getFullYear()}-${String(a.id).padStart(5, '0')}`;
    await q(`INSERT INTO contracts(number,order_id,allocation_id,party_a,party_b,title,body,amount,status,hash) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'sent',$9) ON CONFLICT (number) DO NOTHING`,
      [number, orderId, a.id, order.customer_id, a.entrepreneur_id, `${order.title} — tədarük müqaviləsi`, body, a.amount, contractHash(body)]);
    await notify(a.entrepreneur_id, { title: 'Müqavilə imzaya göndərildi', body: `№ ${number}, məbləğ ${a.amount} ₼`, link: '/panel/muqavileler', kind: 'contract', channels: ['sms'] });
  }
  await q(`UPDATE orders SET status='contracting' WHERE id=$1`, [orderId]);
  await notify(order.customer_id, { title: 'Bütün icraçılar təsdiqlədi', body: `“${order.title}” üzrə müqavilələr imzaya hazırdır.`, link: `/panel/sifaris/${orderId}`, kind: 'contract' });
  return true;
}

export async function respondAllocation(allocId: number, userId: number, accept: boolean, reason?: string) {
  const a = await getAlloc(allocId);
  if (a.entrepreneur_id !== userId) throw new ApiError(403, 'Bu dəvət sizə aid deyil');
  if (a.status !== 'invited') throw new ApiError(400, 'Dəvətə artıq cavab verilib');
  await q(`UPDATE allocations SET status=$2, reason=COALESCE($3, reason) WHERE id=$1`, [allocId, accept ? 'accepted' : 'declined', reason ?? null]);
  await notify(a.customer_id, {
    title: accept ? 'İcraçı dəvəti qəbul etdi' : 'İcraçı dəvətdən imtina etdi',
    body: `${a.qty} ${a.unit} “${a.item_name}”${!accept && reason ? ` — səbəb: ${reason}` : ''}${!accept ? '. AI alternativ icraçı təklif edə bilər.' : ''}`,
    link: `/panel/sifaris/${a.order_id}`, kind: accept ? 'success' : 'warning',
  });
  await maybeStartContracting(a.order_id);
  return { status: accept ? 'accepted' : 'declined' };
}

/** Demo: dəvət olunmuş bütün icraçıların qəbulunu simulyasiya edir. */
export async function simulateAcceptAll(orderId: number) {
  const inv = await q<any>(`SELECT id, entrepreneur_id FROM allocations WHERE order_id=$1 AND status='invited'`, [orderId]);
  for (const a of inv) await respondAllocation(a.id, a.entrepreneur_id, true);
  return { accepted: inv.length };
}

export async function requestSignOtp(contractId: number, userId: number) {
  const c = await one<any>('SELECT * FROM contracts WHERE id=$1', [contractId]);
  if (!c) throw new ApiError(404, 'Müqavilə tapılmadı');
  if (![c.party_a, c.party_b].includes(userId)) throw new ApiError(403, 'Siz bu müqavilənin tərəfi deyilsiniz');
  const code = otpCode();
  await q(`INSERT INTO otp_codes(target,purpose,code_hash,expires_at) VALUES ($1,$2,$3, now() + interval '5 minutes')`, [`user:${userId}`, `contract:${contractId}`, sha256(code)]);
  const u = await one<any>('SELECT phone FROM users WHERE id=$1', [userId]);
  const { sendMessage } = await import('../integrations');
  await sendMessage('sms', userId, u?.phone ?? null, `Hashtag AI: ${c.number} müqaviləsini imzalamaq üçün kod: ${code}`);
  return { sent: true, demo_code: isDemo('sms') ? code : undefined };
}

export async function signContract(contractId: number, userId: number, code: string, opts: { skipOtp?: boolean } = {}) {
  const c = await one<any>('SELECT * FROM contracts WHERE id=$1', [contractId]);
  if (!c) throw new ApiError(404, 'Müqavilə tapılmadı');
  const side = c.party_a === userId ? 'a' : c.party_b === userId ? 'b' : null;
  if (!side) throw new ApiError(403, 'Siz bu müqavilənin tərəfi deyilsiniz');
  if (c.status === 'signed' || c.status === 'cancelled') throw new ApiError(400, 'Müqavilə artıq bağlanıb');
  if ((side === 'a' && c.signed_a_at) || (side === 'b' && c.signed_b_at)) throw new ApiError(400, 'Siz artıq imzalamısınız');
  if (!opts.skipOtp) {
    const otp = await one<any>(`SELECT * FROM otp_codes WHERE target=$1 AND purpose=$2 AND NOT used AND expires_at>now() ORDER BY id DESC LIMIT 1`, [`user:${userId}`, `contract:${contractId}`]);
    if (!otp || otp.code_hash !== sha256(String(code).trim())) throw new ApiError(400, 'Kod yanlışdır və ya vaxtı bitib');
    await q('UPDATE otp_codes SET used=true WHERE id=$1', [otp.id]);
  }
  if (contractHash(c.body) !== c.hash) throw new ApiError(409, 'Sənədin bütövlüyü pozulub');
  const col = side === 'a' ? 'signed_a_at' : 'signed_b_at';
  const [u] = await q<any>(`UPDATE contracts SET ${col}=now(), status = CASE WHEN ${side === 'a' ? 'signed_b_at' : 'signed_a_at'} IS NOT NULL THEN 'signed' ELSE '${side === 'a' ? 'signed_a' : 'signed_b'}' END WHERE id=$1 RETURNING *`, [contractId]);
  const other = side === 'a' ? c.party_b : c.party_a;
  await notify(other, { title: u.status === 'signed' ? 'Müqavilə imzalandı' : 'Qarşı tərəf müqaviləni imzaladı', body: `№ ${c.number}`, link: '/panel/muqavileler', kind: 'contract' });
  if (c.order_id) {
    const pending = await one<any>(`SELECT count(*)::int AS n FROM contracts WHERE order_id=$1 AND status NOT IN ('signed','cancelled')`, [c.order_id]);
    const order = await getOrder(c.order_id);
    if (pending.n === 0 && order.status === 'contracting') {
      await q(`UPDATE orders SET status='awaiting_payment' WHERE id=$1`, [c.order_id]);
      await notify(order.customer_id, { title: 'Bütün müqavilələr imzalandı', body: 'Vəsaiti təhlükəsiz ödəniş hesabına yatıraraq icranı başladın.', link: `/panel/sifaris/${c.order_id}`, kind: 'payment' });
    }
  }
  return u;
}

/** Demo: icraçıların imzasını simulyasiya edir. */
export async function simulateSignatures(orderId: number) {
  const cs = await q<any>(`SELECT id, party_b FROM contracts WHERE order_id=$1 AND signed_b_at IS NULL AND status<>'cancelled'`, [orderId]);
  for (const c of cs) await signContract(c.id, c.party_b, '', { skipOtp: true });
  return { signed: cs.length };
}

export async function payOrder(orderId: number, userId: number) {
  const order = await getOrder(orderId);
  if (order.customer_id !== userId) throw new ApiError(403, 'Bu sifariş sizə məxsus deyil');
  if (order.status !== 'awaiting_payment') throw new ApiError(400, 'Ödəniş üçün bütün müqavilələr imzalanmalıdır');
  const allocs = await q<any>(`SELECT * FROM allocations WHERE order_id=$1 AND status='accepted'`, [orderId]);
  const total = allocs.reduce((s, a) => s + Number(a.amount), 0);
  const hold = await payments.hold(total, String(orderId));
  for (const a of allocs) {
    const commission = Math.round(Number(a.amount) * COMMISSION_RATE * 100) / 100;
    await q(`INSERT INTO payments(order_id,allocation_id,payer_id,payee_id,kind,amount,commission,status,provider,provider_ref) VALUES ($1,$2,$3,$4,'escrow',$5,$6,'held',$7,$8)`,
      [orderId, a.id, userId, a.entrepreneur_id, a.amount, commission, hold.provider, hold.ref]);
    await q(`UPDATE allocations SET status='in_progress' WHERE id=$1`, [a.id]);
    await notify(a.entrepreneur_id, { title: 'Ödəniş təhlükəsiz hesaba yatırıldı', body: `${a.amount} ₼ sizin üçün saxlanılır. İstehsala başlaya bilərsiniz.`, link: `/panel/icra/${a.id}`, kind: 'payment', channels: ['sms', 'whatsapp'] });
  }
  await q(`UPDATE orders SET status='in_progress' WHERE id=$1`, [orderId]);
  return { total, ref: hold.ref, provider: hold.provider };
}

export async function updateProgress(allocId: number, userId: number, progress: number) {
  const a = await getAlloc(allocId);
  if (a.entrepreneur_id !== userId) throw new ApiError(403, 'İcazə yoxdur');
  if (!['in_progress', 'rework'].includes(a.status)) throw new ApiError(400, 'İcra mərhələsində deyil');
  const p = Math.max(0, Math.min(100, Math.round(progress)));
  await q('UPDATE allocations SET progress=$2 WHERE id=$1', [allocId, p]);
  return { progress: p };
}

export async function markDelivered(allocId: number, userId: number) {
  const a = await getAlloc(allocId);
  if (a.entrepreneur_id !== userId) throw new ApiError(403, 'İcazə yoxdur');
  if (!['in_progress', 'rework'].includes(a.status)) throw new ApiError(400, 'İcra mərhələsində deyil');
  await q(`UPDATE allocations SET status='delivered', progress=100 WHERE id=$1`, [allocId]);
  await notify(a.customer_id, { title: 'Məhsul təhvil verildi', body: `${a.qty} ${a.unit} “${a.item_name}”. Keyfiyyət yoxlamasını aparın.`, link: `/panel/sifaris/${a.order_id}`, kind: 'order', channels: ['sms'] });
  await refreshOrderDelivery(a.order_id);
  return { status: 'delivered' };
}

async function refreshOrderDelivery(orderId: number) {
  const r = await one<any>(`SELECT count(*) FILTER (WHERE status IN ('in_progress','rework'))::int AS active, count(*) FILTER (WHERE status='delivered')::int AS delivered FROM allocations WHERE order_id=$1 AND status NOT IN ('declined','cancelled')`, [orderId]);
  if (r.active === 0 && r.delivered > 0) await q(`UPDATE orders SET status='delivered' WHERE id=$1 AND status='in_progress'`, [orderId]);
}

/** Demo: icranı sürətləndirir — bütün paylar təhvil verilir. */
export async function simulateDelivery(orderId: number) {
  const as = await q<any>(`SELECT id, entrepreneur_id FROM allocations WHERE order_id=$1 AND status IN ('in_progress','rework')`, [orderId]);
  for (const a of as) await markDelivered(a.id, a.entrepreneur_id);
  return { delivered: as.length };
}

export const QC_ITEMS: Record<string, string> = {
  miqdar: 'Miqdar müqaviləyə uyğundur',
  qablasdirma: 'Qablaşdırma bütöv və vahiddir',
  keyfiyyet: 'Dad/görünüş nümunəyə uyğundur',
  etiket: 'Etiket və istehsal tarixi var',
  vaxtinda: 'Vaxtında təhvil verilib',
};

export async function qualityCheck(allocId: number, userId: number, input: { checklist: Record<string, boolean>; sample_size: number; defects: number; note?: string }) {
  const a = await getAlloc(allocId);
  if (a.customer_id !== userId) throw new ApiError(403, 'Yalnız sifarişçi yoxlama apara bilər');
  if (a.status !== 'delivered') throw new ApiError(400, 'Yoxlama yalnız təhvil verilmiş pay üçün mümkündür');
  const sample = Math.max(1, Math.round(input.sample_size));
  const defects = Math.max(0, Math.round(input.defects));
  if (defects > sample) throw new ApiError(400, 'Qüsurlu nümunə sayı ümumi saydan çox ola bilməz');
  const rate = defects / sample;
  const critical = ['miqdar', 'keyfiyyet'].every((k) => input.checklist[k]);
  const pass = critical && rate <= 0.05;
  await q(`INSERT INTO quality_checks(allocation_id,inspector_id,checklist,sample_size,defects,result,note) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [allocId, userId, JSON.stringify(input.checklist), sample, defects, pass ? 'pass' : 'fail', input.note ?? null]);
  if (!pass) {
    await q(`UPDATE allocations SET status='rework' WHERE id=$1`, [allocId]);
    await q(`UPDATE orders SET status='in_progress' WHERE id=$1 AND status='delivered'`, [a.order_id]);
    await notify(a.entrepreneur_id, { title: 'Keyfiyyət yoxlamasından keçmədi', body: `Qüsur dərəcəsi ${(rate * 100).toFixed(1)}%. ${input.note ?? ''} Düzəliş edib yenidən təhvil verin.`, link: `/panel/icra/${allocId}`, kind: 'warning', channels: ['sms'] });
    return { result: 'fail', defect_rate: rate };
  }
  // Ödənişin köçürülməsi
  const pay = await one<any>(`SELECT * FROM payments WHERE allocation_id=$1 AND status='held' ORDER BY id DESC LIMIT 1`, [allocId]);
  if (pay) {
    await payments.release(pay.provider_ref);
    await q(`UPDATE payments SET status='released', released_at=now() WHERE id=$1`, [pay.id]);
    const net = Number(pay.amount) - Number(pay.commission);
    await q(`INSERT INTO transactions(user_id,type,category,amount,qty,unit,item,counterparty,description,source) VALUES ($1,'income','Sifariş',$2,$3,$4,$5,$6,$7,'payment')`,
      [a.entrepreneur_id, net, a.qty, a.unit, a.item_name, `Sifariş #${a.order_id}`, `“${a.title}” üzrə ödəniş (komissiya ${pay.commission} ₼ çıxılmaqla)`]);
    await q(`INSERT INTO transactions(user_id,type,category,amount,description,source) VALUES ($1,'expense','Platforma komissiyası',$2,$3,'payment')`, [a.entrepreneur_id, pay.commission, `Sifariş #${a.order_id} komissiyası`]);
  }
  await q(`UPDATE allocations SET status='completed' WHERE id=$1`, [allocId]);
  await notify(a.entrepreneur_id, { title: 'Ödəniş köçürüldü', body: `Keyfiyyət yoxlaması uğurlu oldu. ${pay ? Number(pay.amount) - Number(pay.commission) : 0} ₼ balansınıza köçürüldü.`, link: '/panel/odenisler', kind: 'success', channels: ['sms', 'whatsapp'] });
  // Sifarişin tamamlanması
  const rest = await one<any>(`SELECT count(*)::int AS n FROM allocations WHERE order_id=$1 AND status NOT IN ('completed','declined','cancelled')`, [a.order_id]);
  if (rest.n === 0) {
    await q(`UPDATE orders SET status='completed', completed_at=now() WHERE id=$1`, [a.order_id]);
    const parties = await q<any>(`SELECT DISTINCT entrepreneur_id FROM allocations WHERE order_id=$1 AND status='completed'`, [a.order_id]);
    for (const p of parties) await notify(p.entrepreneur_id, { title: 'Sifarişçini qiymətləndirin', body: `“${a.title}” tamamlandı. 14 gün ərzində rəy yazın.`, link: '/panel/reyler', kind: 'review' });
    await notify(a.customer_id, { title: 'Sifariş tamamlandı', body: 'İcraçıları qiymətləndirin — rəylər hər iki tərəf yazdıqdan sonra dərc olunur.', link: '/panel/reyler', kind: 'review' });
  }
  return { result: 'pass', defect_rate: rate };
}

export async function openDispute(orderId: number, userId: number, reason: string) {
  const order = await getOrder(orderId);
  const isParty = order.customer_id === userId || (await one('SELECT 1 FROM allocations WHERE order_id=$1 AND entrepreneur_id=$2', [orderId, userId]));
  if (!isParty) throw new ApiError(403, 'İcazə yoxdur');
  await q(`UPDATE orders SET status='disputed' WHERE id=$1`, [orderId]);
  await q(`UPDATE payments SET status='frozen' WHERE order_id=$1 AND status='held'`, [orderId]);
  const admins = await q<any>(`SELECT id FROM users WHERE role='admin'`);
  for (const ad of admins) await notify(ad.id, { title: 'Yeni mübahisə', body: `Sifariş #${orderId}: ${reason}`, link: '/panel/admin/sifarisler', kind: 'warning' });
  return { status: 'disputed' };
}

export async function resolveDispute(orderId: number, decision: 'release' | 'refund') {
  const pays = await q<any>(`SELECT * FROM payments WHERE order_id=$1 AND status='frozen'`, [orderId]);
  for (const p of pays) {
    await q(`UPDATE payments SET status=$2, released_at=now() WHERE id=$1`, [p.id, decision === 'release' ? 'released' : 'refunded']);
    await q(`UPDATE allocations SET status=$2 WHERE id=$1`, [p.allocation_id, decision === 'release' ? 'completed' : 'cancelled']);
    await notify(p.payee_id, { title: 'Mübahisə həll olundu', body: decision === 'release' ? 'Vəsait sizə köçürüldü.' : 'Vəsait sifarişçiyə qaytarıldı.', kind: 'info' });
    await notify(p.payer_id, { title: 'Mübahisə həll olundu', body: decision === 'release' ? 'Vəsait icraçıya köçürüldü.' : 'Vəsait sizə qaytarıldı.', kind: 'info' });
  }
  await q(`UPDATE orders SET status=$2, completed_at=now() WHERE id=$1`, [orderId, decision === 'release' ? 'completed' : 'cancelled']);
  return { resolved: pays.length };
}

// ---------------------------------------------------------------- Rəylər
export async function submitReview(input: { orderId: number; fromUser: number; toUser: number; scores: Record<string, number>; comment?: string }) {
  const order = await getOrder(input.orderId);
  if (order.status !== 'completed') throw new ApiError(400, 'Rəy yalnız tamamlanmış sifariş üzrə yazıla bilər');
  const exec = await q<any>(`SELECT DISTINCT entrepreneur_id FROM allocations WHERE order_id=$1 AND status='completed'`, [input.orderId]);
  const execIds = exec.map((e) => e.entrepreneur_id);
  let direction: string;
  if (order.customer_id === input.fromUser && execIds.includes(input.toUser)) direction = 'customer_to_executor';
  else if (execIds.includes(input.fromUser) && order.customer_id === input.toUser) direction = 'executor_to_customer';
  else throw new ApiError(403, 'Bu sifariş üzrə rəy yaza bilməzsiniz');
  const days = (Date.now() - new Date(order.completed_at).getTime()) / 86400000;
  if (days > 14) throw new ApiError(400, 'Rəy yazma müddəti (14 gün) bitib');
  const vals = Object.values(input.scores).map(Number);
  if (!vals.length || vals.some((v) => !(v >= 1 && v <= 5))) throw new ApiError(400, 'Bütün meyarlar 1–5 ulduz arasında qiymətləndirilməlidir');
  const rating = Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 100) / 100;
  const exists = await one('SELECT id FROM reviews WHERE order_id=$1 AND from_user=$2 AND to_user=$3', [input.orderId, input.fromUser, input.toUser]);
  if (exists) throw new ApiError(400, 'Bu sifariş üzrə rəyiniz artıq var');
  await q(`INSERT INTO reviews(order_id,from_user,to_user,direction,scores,rating,comment) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [input.orderId, input.fromUser, input.toUser, direction, JSON.stringify(input.scores), rating, input.comment ?? null]);
  // Qarşı tərəf də yazıbsa — hər ikisi eyni anda dərc olunur
  const reverse = await one<any>('SELECT id FROM reviews WHERE order_id=$1 AND from_user=$2 AND to_user=$3', [input.orderId, input.toUser, input.fromUser]);
  if (reverse) {
    const pub = await q<any>(`UPDATE reviews SET published=true WHERE order_id=$1 AND ((from_user=$2 AND to_user=$3) OR (from_user=$3 AND to_user=$2)) AND NOT published RETURNING to_user, rating`, [input.orderId, input.fromUser, input.toUser]);
    for (const r of pub) await applyRating(r.to_user, Number(r.rating), 1);
    await notify(input.toUser, { title: 'Rəylər dərc olundu', body: 'Hər iki tərəfin rəyi artıq profillərdə görünür.', link: '/panel/reyler', kind: 'review' });
    return { rating, published: true };
  }
  await notify(input.toUser, { title: 'Sizin haqqınızda rəy yazıldı', body: 'Rəy siz də qiymətləndirmə etdikdən sonra (və ya 14 gün sonra) dərc olunacaq.', link: '/panel/reyler', kind: 'review' });
  return { rating, published: false };
}

export async function applyRating(userId: number, rating: number, sign: 1 | -1) {
  await q(`UPDATE users SET
      rating_avg = CASE WHEN rating_count + $3::int <= 0 THEN 0 ELSE ROUND(((rating_avg * rating_count) + $2::numeric * $3::int) / (rating_count + $3::int), 2) END,
      rating_count = GREATEST(0, rating_count + $3::int)
    WHERE id=$1`, [userId, rating, sign]);
}

/** 14 gün keçmiş, cavabsız qalmış rəyləri dərc edir. */
export async function publishExpiredReviews() {
  const rows = await q<any>(`UPDATE reviews r SET published=true FROM orders o WHERE o.id=r.order_id AND NOT r.published AND o.completed_at < now() - interval '14 days' RETURNING r.to_user, r.rating`);
  for (const r of rows) await applyRating(r.to_user, Number(r.rating), 1);
}

// ---------------------------------------------------------------- Təkliflər (açıq tender)
export async function acceptBid(bidId: number, userId: number) {
  const b = await one<any>(`SELECT b.*, o.customer_id, o.title, o.deadline, o.status AS order_status, oi.unit FROM bids b JOIN orders o ON o.id=b.order_id JOIN order_items oi ON oi.id=b.order_item_id WHERE b.id=$1`, [bidId]);
  if (!b) throw new ApiError(404, 'Təklif tapılmadı');
  if (b.customer_id !== userId) throw new ApiError(403, 'İcazə yoxdur');
  if (b.status !== 'pending') throw new ApiError(400, 'Təklif artıq baxılıb');
  if (!['open', 'allocated'].includes(b.order_status)) throw new ApiError(400, 'Sifariş bu mərhələdə deyil');
  const due = new Date(b.deadline + 'T00:00:00');
  due.setDate(due.getDate() - 1);
  const [ent] = await q<any>(`SELECT km_between(u.lat,u.lng,r.lat,r.lng) AS d FROM users u, orders o JOIN regions r ON r.id=o.delivery_region_id WHERE u.id=$1 AND o.id=$2`, [b.entrepreneur_id, b.order_id]);
  await q(`INSERT INTO allocations(order_id,order_item_id,entrepreneur_id,qty,unit_price,amount,distance_km,due_date,status,reason) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'accepted','Açıq tender təklifi')`,
    [b.order_id, b.order_item_id, b.entrepreneur_id, b.qty, b.unit_price, Math.round(b.qty * b.unit_price * 100) / 100, Math.round(ent?.d ?? 0), due.toISOString().slice(0, 10)]);
  await q(`UPDATE bids SET status='accepted' WHERE id=$1`, [bidId]);
  await q(`UPDATE orders SET status='allocated' WHERE id=$1 AND status='open'`, [b.order_id]);
  await notify(b.entrepreneur_id, { title: 'Təklifiniz qəbul edildi', body: `“${b.title}”: ${b.qty} ${b.unit} × ${b.unit_price} ₼`, link: '/panel/sifarislerim', kind: 'success', channels: ['sms', 'whatsapp'] });
  await maybeStartContracting(b.order_id);
  return { ok: true };
}
