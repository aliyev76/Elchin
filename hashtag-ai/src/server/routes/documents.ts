import { register } from '../router';
import { q, one } from '@/lib/db';
import { body, str, ApiError, need } from '@/lib/http';
import { requireUser } from '@/lib/auth';
import * as wf from '@/lib/engine/orders';
import { payments } from '@/lib/integrations';
import { PREMIUM_PRICE } from '@/lib/constants';
import { notify } from '@/lib/notify';
import { contractHash } from '@/lib/engine/contracts';

register([
  // ---------------------------------------------------------------- Müqavilələr
  ['GET', '/contracts', async () => {
    const u = await requireUser();
    return {
      items: await q(`SELECT c.id, c.number, c.title, c.amount, c.status, c.signed_a_at, c.signed_b_at, c.created_at, c.order_id, c.party_a, c.party_b,
        ua.full_name AS party_a_name, ub.full_name AS party_b_name
        FROM contracts c JOIN users ua ON ua.id=c.party_a JOIN users ub ON ub.id=c.party_b WHERE c.party_a=$1 OR c.party_b=$1 OR $2 ORDER BY c.created_at DESC`, [u.id, u.role === 'admin']),
    };
  }],
  ['GET', '/contracts/:id', async ({ params }) => {
    const u = await requireUser();
    const c = need(await one<any>(`SELECT c.*, ua.full_name AS party_a_name, ub.full_name AS party_b_name FROM contracts c JOIN users ua ON ua.id=c.party_a JOIN users ub ON ub.id=c.party_b WHERE c.id=$1`, [Number(params.id)]), 'Müqavilə tapılmadı');
    if (![c.party_a, c.party_b].includes(u.id) && u.role !== 'admin') throw new ApiError(403, 'İcazə yoxdur');
    return { contract: { ...c, integrity_ok: contractHash(c.body) === c.hash }, side: c.party_a === u.id ? 'a' : c.party_b === u.id ? 'b' : null };
  }],
  ['POST', '/contracts/:id/otp', async ({ params }) => {
    const u = await requireUser();
    return wf.requestSignOtp(Number(params.id), u.id);
  }],
  ['POST', '/contracts/:id/sign', async ({ req, params }) => {
    const u = await requireUser();
    const b = await body(req);
    return wf.signContract(Number(params.id), u.id, str(b.code, 'SMS kodu'));
  }],

  // ---------------------------------------------------------------- Ödənişlər
  ['GET', '/payments', async () => {
    const u = await requireUser();
    const items = await q(`SELECT p.*, o.title AS order_title, upr.full_name AS payer_name, upe.full_name AS payee_name FROM payments p LEFT JOIN orders o ON o.id=p.order_id
      LEFT JOIN users upr ON upr.id=p.payer_id LEFT JOIN users upe ON upe.id=p.payee_id WHERE p.payer_id=$1 OR p.payee_id=$1 ORDER BY p.created_at DESC`, [u.id]);
    const [bal] = await q<any>(`SELECT
        COALESCE(sum(amount - commission) FILTER (WHERE payee_id=$1 AND status='held'),0) AS pending_in,
        COALESCE(sum(amount - commission) FILTER (WHERE payee_id=$1 AND status='released'),0) AS received,
        COALESCE(sum(amount - commission) FILTER (WHERE payee_id=$1 AND status='frozen'),0) AS frozen,
        COALESCE(sum(amount) FILTER (WHERE payer_id=$1 AND status IN ('held','frozen') AND kind='escrow'),0) AS in_escrow_out,
        COALESCE(sum(amount) FILTER (WHERE payer_id=$1 AND status IN ('released','paid')),0) AS paid_out,
        COALESCE(sum(commission) FILTER (WHERE payee_id=$1 AND status='released'),0) AS commission_paid
      FROM payments`, [u.id]);
    const me = await one<any>('SELECT plan, plan_until, iban FROM users WHERE id=$1', [u.id]);
    return { items, balance: bal, plan: me };
  }],
  ['POST', '/payments/subscribe', async ({ req }) => {
    const u = await requireUser();
    const b = await body(req);
    if (b.cancel) {
      await q(`UPDATE users SET plan='free', plan_until=NULL WHERE id=$1`, [u.id]);
      return { plan: 'free' };
    }
    const card = String(b.card ?? '').replace(/\s/g, '');
    if (!/^\d{16}$/.test(card)) throw new ApiError(400, 'Kart nömrəsi 16 rəqəmdən ibarət olmalıdır');
    const charge = await payments.charge(PREMIUM_PRICE, 'premium');
    await q(`INSERT INTO payments(payer_id,kind,amount,status,provider,provider_ref) VALUES ($1,'subscription',$2,'paid',$3,$4)`, [u.id, PREMIUM_PRICE, charge.provider, charge.ref]);
    await q(`UPDATE users SET plan='premium', plan_until=CURRENT_DATE + 30 WHERE id=$1`, [u.id]);
    await notify(u.id, { title: 'Premium aktivləşdi', body: `${PREMIUM_PRICE} ₼ ödənildi (demo ödəniş, kart …${card.slice(-4)}).`, kind: 'success' });
    return { plan: 'premium', ref: charge.ref, demo: charge.provider === 'demo' };
  }],

  // ---------------------------------------------------------------- Rəylər
  ['GET', '/reviews', async () => {
    const u = await requireUser();
    await wf.publishExpiredReviews();
    const received = await q(`SELECT r.*, u.full_name AS from_name, o.title AS order_title FROM reviews r JOIN users u ON u.id=r.from_user JOIN orders o ON o.id=r.order_id WHERE r.to_user=$1 AND NOT r.hidden ORDER BY r.created_at DESC`, [u.id]);
    const given = await q(`SELECT r.*, u.full_name AS to_name, o.title AS order_title FROM reviews r JOIN users u ON u.id=r.to_user JOIN orders o ON o.id=r.order_id WHERE r.from_user=$1 ORDER BY r.created_at DESC`, [u.id]);
    // Yazılmalı rəylər: son 14 gündə tamamlanmış sifarişlər üzrə
    const pending = await q(`
      SELECT o.id AS order_id, o.title, o.completed_at, a.entrepreneur_id AS to_user, eu.full_name AS to_name, 'customer_to_executor' AS direction
      FROM orders o JOIN allocations a ON a.order_id=o.id AND a.status='completed' JOIN users eu ON eu.id=a.entrepreneur_id
      WHERE o.customer_id=$1 AND o.status='completed' AND o.completed_at > now() - interval '14 days'
        AND NOT EXISTS (SELECT 1 FROM reviews r WHERE r.order_id=o.id AND r.from_user=$1 AND r.to_user=a.entrepreneur_id)
      UNION
      SELECT o.id, o.title, o.completed_at, o.customer_id, cu.full_name, 'executor_to_customer'
      FROM orders o JOIN allocations a ON a.order_id=o.id AND a.status='completed' AND a.entrepreneur_id=$1 JOIN users cu ON cu.id=o.customer_id
      WHERE o.status='completed' AND o.completed_at > now() - interval '14 days'
        AND NOT EXISTS (SELECT 1 FROM reviews r WHERE r.order_id=o.id AND r.from_user=$1 AND r.to_user=o.customer_id)`, [u.id]);
    const me = await one<any>('SELECT rating_avg, rating_count FROM users WHERE id=$1', [u.id]);
    // Kor rəy prinsipi: dərc olunmamış rəyin məzmunu qarşı tərəfə göstərilmir
    const safeReceived = received.map((r: any) => (r.published ? r : { ...r, comment: null, scores: {}, rating: null }));
    return { received: safeReceived, given, pending, rating: me };
  }],
  ['POST', '/reviews', async ({ req }) => {
    const u = await requireUser();
    const b = await body(req);
    return wf.submitReview({ orderId: Number(b.order_id), fromUser: u.id, toUser: Number(b.to_user), scores: b.scores ?? {}, comment: str(b.comment, 'Rəy', { optional: true, max: 1000 }) ?? undefined });
  }],
  ['PATCH', '/reviews/:id', async ({ req, params }) => {
    const u = await requireUser();
    const b = await body(req);
    const r = need(await one<any>('SELECT * FROM reviews WHERE id=$1', [Number(params.id)]));
    if (r.to_user !== u.id) throw new ApiError(403, 'Yalnız sizin haqqınızda yazılmış rəyə cavab verə bilərsiniz');
    if (b.reply !== undefined) await q('UPDATE reviews SET reply=$2 WHERE id=$1', [r.id, str(b.reply, 'Cavab', { max: 600 })]);
    if (b.report) {
      await q('UPDATE reviews SET reported=true WHERE id=$1', [r.id]);
      const admins = await q<any>(`SELECT id FROM users WHERE role='admin'`);
      for (const a of admins) await notify(a.id, { title: 'Rəy şikayət edildi', body: String(b.report_reason ?? ''), link: '/panel/admin/reyler', kind: 'warning' });
    }
    return { ok: true };
  }],
]);
