import { register, csv } from '../router';
import { q, one } from '@/lib/db';
import { body, str, ApiError, need } from '@/lib/http';
import { requireUser, audit } from '@/lib/auth';
import { notify } from '@/lib/notify';
import { resolveDispute, applyRating } from '@/lib/engine/orders';
import { integrationStatus } from '@/lib/integrations';
import { aiMode } from '@/lib/ai/assistant';

const admin = () => requireUser('admin');

register([
  ['GET', '/admin/stats', async () => {
    await admin();
    const [s] = await q<any>(`SELECT
      (SELECT count(*)::int FROM users WHERE role='entrepreneur') AS entrepreneurs,
      (SELECT count(*)::int FROM users WHERE role='entrepreneur' AND is_self_employed) AS self_employed,
      (SELECT count(*)::int FROM users WHERE role='customer') AS customers,
      (SELECT count(*)::int FROM users WHERE verification_status='pending') AS pending_verification,
      (SELECT count(*)::int FROM orders WHERE status NOT IN ('completed','cancelled','draft')) AS active_orders,
      (SELECT count(*)::int FROM orders WHERE status='completed') AS completed_orders,
      (SELECT count(*)::int FROM orders WHERE status='disputed') AS disputes,
      (SELECT COALESCE(sum(amount),0) FROM payments WHERE kind='escrow' AND status IN ('held','released','frozen')) AS gmv,
      (SELECT COALESCE(sum(amount),0) FROM payments WHERE kind='escrow' AND status IN ('held','frozen')) AS escrow_balance,
      (SELECT COALESCE(sum(commission),0) FROM payments WHERE status='released') AS commission,
      (SELECT COALESCE(sum(amount),0) FROM payments WHERE kind='subscription' AND status='paid') AS subscriptions,
      (SELECT count(*)::int FROM users WHERE plan='premium') AS premium_users,
      (SELECT count(*)::int FROM ai_messages WHERE role='user') AS ai_queries,
      (SELECT count(*)::int FROM ai_messages WHERE feedback='useful') AS ai_useful,
      (SELECT count(*)::int FROM ai_messages WHERE feedback='not_useful') AS ai_not_useful,
      (SELECT count(*)::int FROM quality_checks WHERE result='pass') AS qc_pass,
      (SELECT count(*)::int FROM quality_checks WHERE result='fail') AS qc_fail,
      (SELECT count(*)::int FROM contact_requests WHERE NOT handled) AS open_contacts`);
    const bySector = await q(`SELECT s.name AS sector, count(u.id)::int AS n FROM sectors s LEFT JOIN users u ON u.sector=s.key AND u.role='entrepreneur' GROUP BY s.name ORDER BY n DESC`);
    const monthly = await q(`SELECT to_char(date_trunc('month', created_at),'YYYY-MM') AS month, COALESCE(sum(amount),0) AS gmv, COALESCE(sum(commission),0) AS commission FROM payments WHERE kind='escrow' GROUP BY 1 ORDER BY 1`);
    const regions = await q(`SELECT r.name, count(u.id)::int AS n FROM regions r JOIN users u ON u.region_id=r.id AND u.role='entrepreneur' GROUP BY r.name ORDER BY n DESC LIMIT 8`);
    const info = await q<any>('SELECT key, value FROM system_info');
    return { stats: s, by_sector: bySector, monthly, top_regions: regions, integrations: { ...integrationStatus(), ai: aiMode() }, system: Object.fromEntries(info.map((i) => [i.key, i.value])) };
  }],

  ['GET', '/admin/users', async ({ url }) => {
    await admin();
    const s = url.searchParams;
    const params: unknown[] = [];
    const conds = ['TRUE'];
    if (s.get('role')) {
      params.push(s.get('role'));
      conds.push(`u.role=$${params.length}`);
    }
    if (s.get('status')) {
      params.push(s.get('status'));
      conds.push(`u.verification_status=$${params.length}`);
    }
    if (s.get('q')) {
      params.push(`%${s.get('q')}%`);
      conds.push(`(u.full_name ILIKE $${params.length} OR u.email ILIKE $${params.length} OR u.voen ILIKE $${params.length})`);
    }
    return {
      items: await q(`SELECT u.id, u.email, u.phone, u.role, u.account_type, u.full_name, u.voen, u.sector, u.verification_status, u.verification_note, u.rating_avg, u.rating_count, u.plan, u.is_blocked, u.is_self_employed, u.created_at, r.name AS region,
        (SELECT count(*)::int FROM documents d WHERE d.user_id=u.id) AS docs
        FROM users u LEFT JOIN regions r ON r.id=u.region_id WHERE ${conds.join(' AND ')} ORDER BY u.created_at DESC LIMIT 300`, params),
    };
  }],
  ['PATCH', '/admin/users/:id', async ({ req, params }) => {
    const a = await admin();
    const b = await body(req);
    const id = Number(params.id);
    if (id === a.id) throw new ApiError(400, 'Öz hesabınızı dəyişə bilməzsiniz');
    if (typeof b.is_blocked === 'boolean') {
      await q('UPDATE users SET is_blocked=$2 WHERE id=$1', [id, b.is_blocked]);
      if (b.is_blocked) await q('DELETE FROM sessions WHERE user_id=$1', [id]);
    }
    await audit(a.id, 'admin_user_update', 'user', id, b);
    return { ok: true };
  }],

  ['GET', '/admin/verification', async () => {
    await admin();
    const users = await q<any>(`SELECT u.id, u.full_name, u.email, u.phone, u.account_type, u.voen, u.legal_form, u.legal_address, u.address, u.sector, u.equipment, u.capacity_daily, u.is_self_employed, u.beneficiary_no, u.created_at, r.name AS region,
      v.name AS registry_name, v.status AS registry_status, v.taxpayer_type
      FROM users u LEFT JOIN regions r ON r.id=u.region_id LEFT JOIN voen_registry v ON v.voen=u.voen WHERE u.verification_status='pending' ORDER BY u.created_at`);
    for (const u of users) u.documents = await q('SELECT id, kind, filename, mime, size FROM documents WHERE user_id=$1', [u.id]);
    return { items: users };
  }],
  ['POST', '/admin/verification/:id', async ({ req, params }) => {
    const a = await admin();
    const b = await body(req);
    const id = Number(params.id);
    const decision = b.decision === 'approve' ? 'verified' : 'rejected';
    const note = decision === 'rejected' ? str(b.note, 'Səbəb', { min: 3 }) : null;
    await q('UPDATE users SET verification_status=$2, verification_note=$3 WHERE id=$1', [id, decision, note]);
    await notify(id, decision === 'verified'
      ? { title: 'Profiliniz təsdiqləndi', body: 'Artıq tenderlərdə iştirak edə və ödəniş qəbul edə bilərsiniz.', link: '/panel', kind: 'success', channels: ['sms'] }
      : { title: 'Profil üçün düzəliş tələb olunur', body: note ?? '', link: '/panel/profil', kind: 'warning', channels: ['sms'] });
    await audit(a.id, 'verification', 'user', id, { decision, note });
    return { ok: true };
  }],

  ['GET', '/admin/orders', async ({ url }) => {
    await admin();
    const st = url.searchParams.get('status');
    return {
      items: await q(`SELECT o.*, cu.full_name AS customer_name, r.name AS region, (SELECT sum(qty)::int FROM order_items WHERE order_id=o.id) AS total_qty,
        (SELECT count(DISTINCT entrepreneur_id)::int FROM allocations a WHERE a.order_id=o.id AND a.status NOT IN ('declined','cancelled')) AS executors,
        (SELECT COALESCE(sum(amount),0) FROM allocations a WHERE a.order_id=o.id AND a.status NOT IN ('declined','cancelled')) AS amount
        FROM orders o JOIN users cu ON cu.id=o.customer_id LEFT JOIN regions r ON r.id=o.delivery_region_id ${st ? 'WHERE o.status=$1' : ''} ORDER BY o.created_at DESC LIMIT 200`, st ? [st] : []),
    };
  }],
  ['POST', '/admin/orders/:id/resolve', async ({ req, params }) => {
    const a = await admin();
    const b = await body(req);
    const r = await resolveDispute(Number(params.id), b.decision === 'refund' ? 'refund' : 'release');
    await audit(a.id, 'dispute_resolve', 'order', Number(params.id), b);
    return r;
  }],

  ['GET', '/admin/payments', async () => {
    await admin();
    return {
      items: await q(`SELECT p.*, o.title AS order_title, upr.full_name AS payer_name, upe.full_name AS payee_name FROM payments p LEFT JOIN orders o ON o.id=p.order_id
        LEFT JOIN users upr ON upr.id=p.payer_id LEFT JOIN users upe ON upe.id=p.payee_id ORDER BY p.created_at DESC LIMIT 300`),
    };
  }],

  ['GET', '/admin/reviews', async () => {
    await admin();
    return {
      items: await q(`SELECT r.*, uf.full_name AS from_name, ut.full_name AS to_name, o.title AS order_title FROM reviews r JOIN users uf ON uf.id=r.from_user JOIN users ut ON ut.id=r.to_user JOIN orders o ON o.id=r.order_id
        ORDER BY r.reported DESC, r.created_at DESC LIMIT 200`),
    };
  }],
  ['PATCH', '/admin/reviews/:id', async ({ req, params }) => {
    const a = await admin();
    const b = await body(req);
    const r = need(await one<any>('SELECT * FROM reviews WHERE id=$1', [Number(params.id)]));
    const hide = !!b.hidden;
    if (hide !== r.hidden) {
      await q('UPDATE reviews SET hidden=$2, reported=false WHERE id=$1', [r.id, hide]);
      if (r.published) await applyRating(r.to_user, Number(r.rating), hide ? -1 : 1);
    } else await q('UPDATE reviews SET reported=false WHERE id=$1', [r.id]);
    await audit(a.id, 'review_moderation', 'review', r.id, { hidden: hide });
    return { ok: true };
  }],

  ['GET', '/admin/quality', async () => {
    await admin();
    const checks = await q(`SELECT qc.*, a.qty, oi.name AS item_name, oi.unit, eu.full_name AS executor, iu.full_name AS inspector, o.title AS order_title
      FROM quality_checks qc JOIN allocations a ON a.id=qc.allocation_id JOIN order_items oi ON oi.id=a.order_item_id JOIN users eu ON eu.id=a.entrepreneur_id JOIN users iu ON iu.id=qc.inspector_id JOIN orders o ON o.id=a.order_id
      ORDER BY qc.created_at DESC LIMIT 200`);
    const byExec = await q(`SELECT eu.full_name AS executor, count(*)::int AS checks, count(*) FILTER (WHERE qc.result='pass')::int AS passed, round(avg(qc.defects::numeric / NULLIF(qc.sample_size,0)) * 100, 1) AS defect_pct
      FROM quality_checks qc JOIN allocations a ON a.id=qc.allocation_id JOIN users eu ON eu.id=a.entrepreneur_id GROUP BY eu.full_name ORDER BY checks DESC`);
    return { checks, by_executor: byExec };
  }],

  ['GET', '/admin/messages', async () => {
    await admin();
    return { items: await q(`SELECT m.*, u.full_name FROM message_log m LEFT JOIN users u ON u.id=m.user_id ORDER BY m.id DESC LIMIT 200`) };
  }],
  ['GET', '/admin/contacts', async () => {
    await admin();
    return { items: await q('SELECT * FROM contact_requests ORDER BY handled, created_at DESC') };
  }],
  ['PATCH', '/admin/contacts/:id', async ({ params }) => {
    await admin();
    await q('UPDATE contact_requests SET handled=true WHERE id=$1', [Number(params.id)]);
    return { ok: true };
  }],
  ['GET', '/admin/audit', async () => {
    await admin();
    return { items: await q(`SELECT a.*, u.full_name FROM audit_log a LEFT JOIN users u ON u.id=a.user_id ORDER BY a.id DESC LIMIT 200`) };
  }],

  ['GET', '/admin/export', async ({ url }) => {
    await admin();
    const t = url.searchParams.get('type');
    if (t === 'users') return csv(await q(`SELECT u.id, u.full_name AS ad, u.email, u.phone AS telefon, u.role AS rol, u.voen, s.name AS sahe, r.name AS rayon, u.verification_status AS status, u.rating_avg AS reytinq, u.is_self_employed AS ozunumesgul, u.created_at AS qeydiyyat FROM users u LEFT JOIN regions r ON r.id=u.region_id LEFT JOIN sectors s ON s.key=u.sector ORDER BY u.id`), 'hashtag-istifadeciler.csv');
    if (t === 'orders') return csv(await q(`SELECT o.id, o.title AS basliq, cu.full_name AS sifarisci, o.type AS nov, o.status, o.deadline AS son_tarix, o.budget AS budce, o.created_at AS yaradilib FROM orders o JOIN users cu ON cu.id=o.customer_id ORDER BY o.id`), 'hashtag-sifarisler.csv');
    if (t === 'payments') return csv(await q(`SELECT p.id, p.kind AS nov, p.amount AS mebleg, p.commission AS komissiya, p.status, p.provider AS provayder, p.provider_ref AS istinad, p.created_at AS tarix FROM payments p ORDER BY p.id`), 'hashtag-odenisler.csv');
    if (t === 'regions') {
      const { mapStats } = await import('@/lib/engine/analytics');
      const rows = (await mapStats(null, { detailed: true })).map((r) => ({ rayon: r.name, sahibkar: r.entrepreneurs, ozunumesgul: r.self_employed, teleb_indeksi: r.demand, teklif_indeksi: r.supply_index, tovsiye: r.recommendation }));
      return csv(rows, 'hashtag-regional-tehlil.csv');
    }
    throw new ApiError(400, 'Naməlum ixrac növü');
  }],
]);
