import { register } from '../router';
import { q, one, tx } from '@/lib/db';
import { body, str, num, ApiError, need } from '@/lib/http';
import { requireUser, getUser, audit } from '@/lib/auth';
import { detectItemKey, SECTORS } from '@/lib/constants';
import { planOrder, applyPlan } from '@/lib/engine/allocation';
import * as wf from '@/lib/engine/orders';
import { notify } from '@/lib/notify';

register([
  // Siyahı: scope=public (açıq sifarişlər), mine (verdiyim), executing (icra etdiyim)
  ['GET', '/orders', async ({ url }) => {
    const s = url.searchParams;
    const scope = s.get('scope') ?? 'public';
    const me = await getUser();
    if (scope === 'mine') {
      if (!me) throw new ApiError(401, 'Daxil olun');
      return {
        items: await q(`SELECT o.*, r.name AS region, (SELECT sum(qty)::int FROM order_items WHERE order_id=o.id) AS total_qty,
          (SELECT count(DISTINCT entrepreneur_id)::int FROM allocations a WHERE a.order_id=o.id AND a.status NOT IN ('declined','cancelled')) AS executors,
          (SELECT COALESCE(sum(amount),0) FROM allocations a WHERE a.order_id=o.id AND a.status NOT IN ('declined','cancelled')) AS allocated_amount,
          (SELECT count(*)::int FROM bids b WHERE b.order_id=o.id AND b.status='pending') AS pending_bids
          FROM orders o LEFT JOIN regions r ON r.id=o.delivery_region_id WHERE o.customer_id=$1 ORDER BY o.created_at DESC`, [me.id]),
      };
    }
    if (scope === 'executing') {
      if (!me) throw new ApiError(401, 'Daxil olun');
      return {
        items: await q(`SELECT a.*, o.title, o.deadline, o.type AS order_type, o.status AS order_status, oi.name AS item_name, oi.unit, cu.full_name AS customer_name,
          (SELECT status FROM contracts c WHERE c.allocation_id=a.id ORDER BY id DESC LIMIT 1) AS contract_status,
          (SELECT status FROM payments p WHERE p.allocation_id=a.id ORDER BY id DESC LIMIT 1) AS payment_status
          FROM allocations a JOIN orders o ON o.id=a.order_id JOIN order_items oi ON oi.id=a.order_item_id JOIN users cu ON cu.id=o.customer_id
          WHERE a.entrepreneur_id=$1 ORDER BY CASE a.status WHEN 'invited' THEN 0 WHEN 'rework' THEN 1 WHEN 'in_progress' THEN 2 WHEN 'accepted' THEN 3 WHEN 'delivered' THEN 4 ELSE 5 END, a.created_at DESC`, [me.id]),
      };
    }
    const params: unknown[] = [me?.id ?? 0];
    const conds = [`o.status='open'`];
    if (s.get('category')) {
      params.push(s.get('category'));
      conds.push(`EXISTS (SELECT 1 FROM order_items oi WHERE oi.order_id=o.id AND oi.category=$${params.length})`);
    }
    if (s.get('region')) {
      params.push(Number(s.get('region')));
      conds.push(`o.delivery_region_id=$${params.length}`);
    }
    if (s.get('type')) {
      params.push(s.get('type'));
      conds.push(`o.type=$${params.length}`);
    }
    if (s.get('q')) {
      params.push(`%${s.get('q')}%`);
      conds.push(`(o.title ILIKE $${params.length} OR o.description ILIKE $${params.length})`);
    }
    return {
      items: await q(`SELECT o.id, o.title, o.description, o.category, o.budget, o.deadline, o.type, o.status, o.created_at, r.name AS region, cu.full_name AS customer_name, cu.rating_avg AS customer_rating,
        (SELECT json_agg(json_build_object('id',oi.id,'name',oi.name,'qty',oi.qty,'unit',oi.unit,'category',oi.category,'target_price',oi.target_price) ORDER BY oi.id) FROM order_items oi WHERE oi.order_id=o.id) AS items,
        (SELECT count(*)::int FROM bids b WHERE b.order_id=o.id) AS bids,
        (SELECT count(*)::int FROM bids b WHERE b.order_id=o.id AND b.entrepreneur_id=$1) AS my_bids
        FROM orders o JOIN users cu ON cu.id=o.customer_id LEFT JOIN regions r ON r.id=o.delivery_region_id WHERE ${conds.join(' AND ')} ORDER BY o.deadline`, params),
    };
  }],

  ['POST', '/orders', async ({ req }) => {
    const u = await requireUser('customer', 'entrepreneur');
    const b = await body(req);
    const type = str(b.type, 'Sifariş növü');
    if (!['open', 'invited', 'collective', 'direct'].includes(type)) throw new ApiError(400, 'Sifariş növü yanlışdır');
    const deadline = str(b.deadline, 'Son tarix');
    if (new Date(deadline) <= new Date()) throw new ApiError(400, 'Son tarix gələcəkdə olmalıdır');
    let items: any[] = Array.isArray(b.items) ? b.items : [];
    let directTo: { owner_id: number; price: number; id: number } | null = null;
    if (type === 'direct') {
      const p = need(await one<any>('SELECT * FROM products WHERE id=$1 AND is_active', [Number(b.product_id)]), 'Məhsul tapılmadı', 400);
      if (p.owner_id === u.id) throw new ApiError(400, 'Öz məhsulunuza sifariş verə bilməzsiniz');
      const qty = num(b.qty, 'Miqdar', { min: 1, int: true });
      if (qty < p.min_order) throw new ApiError(400, `Minimum sifariş: ${p.min_order} ${p.unit}`);
      items = [{ name: p.name, category: p.category, qty, unit: p.unit, target_price: p.price, item_key: p.item_key }];
      directTo = p;
    }
    if (!items.length) throw new ApiError(400, 'Ən azı bir sifariş maddəsi əlavə edin');
    for (const it of items) {
      str(it.name, 'Maddənin adı');
      num(it.qty, 'Miqdar', { min: 1, int: true });
      if (!SECTORS.some((s) => s.key === it.category)) throw new ApiError(400, `“${it.name}” üçün kateqoriya seçin`);
    }
    const regionId = num(b.delivery_region_id, 'Çatdırılma rayonu', { int: true });
    const orderId = await tx(async (Q) => {
      const [o] = await Q<{ id: number }>(
        `INSERT INTO orders(customer_id,title,category,description,budget,deadline,delivery_region_id,delivery_address,type,status,min_rating,require_verified,max_executors,advance_pct,quality_requirements)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING id`,
        [u.id, str(b.title, 'Başlıq', { min: 4, max: 160 }), items[0].category, str(b.description, 'Təsvir', { optional: true, max: 2000 }), num(b.budget, 'Büdcə', { optional: true, min: 0 }), deadline, regionId,
          b.delivery_address || null, type, type === 'direct' ? 'allocated' : 'open', Number(b.min_rating) || 0, b.require_verified !== false, Math.min(20, Math.max(1, Number(b.max_executors) || 5)), Number(b.advance_pct) || 0, b.quality_requirements || null],
      );
      for (const it of items) {
        const [row] = await Q<{ id: number }>('INSERT INTO order_items(order_id,name,category,item_key,qty,unit,target_price) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id',
          [o.id, it.name, it.category, it.item_key || detectItemKey(it.name), Number(it.qty), it.unit || 'ədəd', it.target_price ? Number(it.target_price) : null]);
        if (directTo) {
          const due = new Date(deadline);
          due.setDate(due.getDate() - 1);
          const [a] = await Q<{ id: number }>(`INSERT INTO allocations(order_id,order_item_id,entrepreneur_id,qty,unit_price,amount,due_date,status,reason) VALUES ($1,$2,$3,$4,$5,$6,$7,'invited','Birbaşa sifariş') RETURNING id`,
            [o.id, row.id, directTo.owner_id, Number(it.qty), directTo.price, Math.round(Number(it.qty) * directTo.price * 100) / 100, due.toISOString().slice(0, 10)]);
          await notify(directTo.owner_id, { title: 'Yeni birbaşa sifariş', body: `${it.qty} ${it.unit} “${it.name}” — ${Math.round(Number(it.qty) * directTo.price * 100) / 100} ₼`, link: `/panel/icra/${a.id}`, kind: 'order', channels: ['sms', 'whatsapp'] });
        }
      }
      return o.id;
    });
    await audit(u.id, 'order_create', 'order', orderId, { type });
    // Açıq tenderlər: uyğun sahibkarlara bildiriş
    if (type === 'open') {
      const ents = await q<any>(`SELECT id FROM users WHERE role='entrepreneur' AND sector=$1 AND verification_status='verified' LIMIT 30`, [items[0].category]);
      for (const e of ents) await notify(e.id, { title: 'Sahənizə uyğun yeni tender', body: String(b.title), link: '/panel/tenderler', kind: 'order' });
    }
    return { id: orderId };
  }],

  ['GET', '/orders/:id', async ({ params }) => {
    const id = Number(params.id);
    const me = await getUser();
    const o = need(await one<any>(`SELECT o.*, r.name AS region, cu.full_name AS customer_name, cu.rating_avg AS customer_rating, cu.verification_status AS customer_verified
      FROM orders o JOIN users cu ON cu.id=o.customer_id LEFT JOIN regions r ON r.id=o.delivery_region_id WHERE o.id=$1`, [id]), 'Sifariş tapılmadı');
    const isOwner = me?.id === o.customer_id;
    const isAdmin = me?.role === 'admin';
    const myAlloc = me ? await q<any>('SELECT id FROM allocations WHERE order_id=$1 AND entrepreneur_id=$2', [id, me.id]) : [];
    if (!isOwner && !isAdmin && !myAlloc.length && o.status !== 'open') throw new ApiError(403, 'Bu sifarişə baxmaq icazəniz yoxdur');
    const items = await q('SELECT * FROM order_items WHERE order_id=$1 ORDER BY id', [id]);
    const full = isOwner || isAdmin;
    const allocations = await q(`SELECT a.*, u.full_name, u.phone, u.rating_avg, u.rating_count, r.name AS region, oi.name AS item_name, oi.unit,
      (SELECT row_to_json(qc) FROM (SELECT result, defects, sample_size, note, checklist, created_at FROM quality_checks WHERE allocation_id=a.id ORDER BY id DESC LIMIT 1) qc) AS last_qc,
      (SELECT id FROM contracts c WHERE c.allocation_id=a.id AND c.status<>'cancelled' ORDER BY id DESC LIMIT 1) AS contract_id,
      (SELECT status FROM contracts c WHERE c.allocation_id=a.id AND c.status<>'cancelled' ORDER BY id DESC LIMIT 1) AS contract_status,
      (SELECT status FROM payments p WHERE p.allocation_id=a.id ORDER BY id DESC LIMIT 1) AS payment_status
      FROM allocations a JOIN users u ON u.id=a.entrepreneur_id LEFT JOIN regions r ON r.id=u.region_id JOIN order_items oi ON oi.id=a.order_item_id
      WHERE a.order_id=$1 ${full ? '' : 'AND a.entrepreneur_id=$2'} ORDER BY a.order_item_id, a.qty DESC`, full ? [id] : [id, me?.id ?? 0]);
    const bids = full
      ? await q(`SELECT b.*, u.full_name, u.rating_avg, u.rating_count, r.name AS region, oi.name AS item_name, oi.unit FROM bids b JOIN users u ON u.id=b.entrepreneur_id LEFT JOIN regions r ON r.id=u.region_id JOIN order_items oi ON oi.id=b.order_item_id WHERE b.order_id=$1 ORDER BY b.unit_price`, [id])
      : me ? await q('SELECT * FROM bids WHERE order_id=$1 AND entrepreneur_id=$2', [id, me.id]) : [];
    const payments = full ? await q(`SELECT p.*, u.full_name AS payee_name FROM payments p LEFT JOIN users u ON u.id=p.payee_id WHERE p.order_id=$1 ORDER BY p.id`, [id]) : [];
    const reviews = me ? await q(`SELECT * FROM reviews WHERE order_id=$1 AND (from_user=$2 OR to_user=$2 OR $3)`, [id, me.id, isAdmin]) : [];
    return { order: o, items, allocations, bids, payments, reviews, role: isOwner ? 'owner' : isAdmin ? 'admin' : myAlloc.length ? 'executor' : 'viewer' };
  }],

  ['PATCH', '/orders/:id', async ({ req, params }) => {
    const u = await requireUser();
    const b = await body(req);
    const o = need(await one<any>('SELECT * FROM orders WHERE id=$1', [Number(params.id)]));
    if (o.customer_id !== u.id) throw new ApiError(403, 'İcazə yoxdur');
    if (b.action === 'cancel') {
      if (['in_progress', 'delivered', 'completed'].includes(o.status)) throw new ApiError(400, 'Ödənişi edilmiş sifariş ləğv oluna bilməz — mübahisə açın');
      await q(`UPDATE orders SET status='cancelled' WHERE id=$1`, [o.id]);
      const ex = await q<any>(`UPDATE allocations SET status='cancelled' WHERE order_id=$1 AND status NOT IN ('declined','cancelled') RETURNING entrepreneur_id`, [o.id]);
      await q(`UPDATE contracts SET status='cancelled' WHERE order_id=$1 AND status<>'signed'`, [o.id]);
      for (const e of ex) await notify(e.entrepreneur_id, { title: 'Sifariş ləğv edildi', body: o.title, kind: 'warning' });
      return { ok: true };
    }
    throw new ApiError(400, 'Naməlum əməliyyat');
  }],

  // AI bölgüsünün önizləməsi
  ['POST', '/orders/:id/plan', async ({ req, params }) => {
    const u = await requireUser();
    const id = Number(params.id);
    const o = need(await one<any>('SELECT * FROM orders WHERE id=$1', [id]));
    if (o.customer_id !== u.id && u.role !== 'admin') throw new ApiError(403, 'İcazə yoxdur');
    const b = await body(req).catch(() => ({}) as any);
    return planOrder(id, {
      maxExecutors: b.max_executors ? Math.min(20, Math.max(1, Number(b.max_executors))) : undefined,
      maxSharePct: b.max_share_pct ? Math.min(100, Math.max(20, Number(b.max_share_pct))) : undefined,
      onlyItemId: b.only_item_id ? Number(b.only_item_id) : undefined,
    });
  }],

  // Planın təsdiqi (server planı yenidən hesablayır — müştəri tərəfindən göndərilən rəqəmlərə etibar edilmir)
  ['POST', '/orders/:id/allocate', async ({ req, params }) => {
    const u = await requireUser();
    const id = Number(params.id);
    const b = await body(req).catch(() => ({}) as any);
    const o = need(await one<any>('SELECT * FROM orders WHERE id=$1', [id]));
    if (o.customer_id !== u.id) throw new ApiError(403, 'İcazə yoxdur');
    const onlyItemId = b.only_item_id ? Number(b.only_item_id) : undefined;
    if (!onlyItemId) {
      const active = await one<any>(`SELECT count(*)::int AS n FROM allocations WHERE order_id=$1 AND status NOT IN ('declined','cancelled')`, [id]);
      if (active.n > 0) throw new ApiError(400, 'Bölgü artıq təsdiqlənib. İmtina edən icraçı üçün “Alternativ icraçı tap” istifadə edin.');
    }
    const plan = await planOrder(id, { maxExecutors: b.max_executors ? Number(b.max_executors) : undefined, maxSharePct: b.max_share_pct ? Number(b.max_share_pct) : undefined, onlyItemId });
    if (plan.items.every((i) => i.rows.length === 0)) throw new ApiError(400, 'Uyğun icraçı tapılmadı');
    const r = await applyPlan(id, u.id, plan);
    await audit(u.id, 'order_allocate', 'order', id, { executors: plan.executors, total: plan.total });
    return { ...r, plan };
  }],

  // Sifariş üzrə iş axını əməliyyatları
  ['POST', '/orders/:id/action', async ({ req, params }) => {
    const u = await requireUser();
    const id = Number(params.id);
    const b = await body(req);
    const o = need(await one<any>('SELECT * FROM orders WHERE id=$1', [id]));
    const owner = o.customer_id === u.id;
    switch (b.action) {
      case 'pay':
        return wf.payOrder(id, u.id);
      case 'dispute':
        return wf.openDispute(id, u.id, str(b.reason, 'Səbəb', { min: 5 }));
      // Demo nümayiş üçün: qarşı tərəflərin hərəkətlərini simulyasiya edir
      case 'simulate_accept':
        if (!owner) throw new ApiError(403, 'İcazə yoxdur');
        return wf.simulateAcceptAll(id);
      case 'simulate_sign':
        if (!owner) throw new ApiError(403, 'İcazə yoxdur');
        return wf.simulateSignatures(id);
      case 'simulate_delivery':
        if (!owner) throw new ApiError(403, 'İcazə yoxdur');
        return wf.simulateDelivery(id);
      case 'sign_all': {
        if (!owner) throw new ApiError(403, 'İcazə yoxdur');
        // Bir SMS kodu ilə bütün müqavilələrin imzalanması: kod əvvəlcə ilk müqavilə üçün istənilir
        const cs = await q<any>(`SELECT id FROM contracts WHERE order_id=$1 AND party_a=$2 AND signed_a_at IS NULL AND status<>'cancelled' ORDER BY id`, [id, u.id]);
        if (!cs.length) throw new ApiError(400, 'İmzalanmalı müqavilə yoxdur');
        await wf.signContract(cs[0].id, u.id, str(b.code, 'SMS kodu'));
        for (const c of cs.slice(1)) await wf.signContract(c.id, u.id, '', { skipOtp: true });
        return { signed: cs.length };
      }
      case 'sign_all_otp': {
        if (!owner) throw new ApiError(403, 'İcazə yoxdur');
        const c = await one<any>(`SELECT id FROM contracts WHERE order_id=$1 AND party_a=$2 AND signed_a_at IS NULL AND status<>'cancelled' ORDER BY id LIMIT 1`, [id, u.id]);
        if (!c) throw new ApiError(400, 'İmzalanmalı müqavilə yoxdur');
        return wf.requestSignOtp(c.id, u.id);
      }
      default:
        throw new ApiError(400, 'Naməlum əməliyyat');
    }
  }],

  // Açıq tenderə təklif
  ['POST', '/orders/:id/bids', async ({ req, params }) => {
    const u = await requireUser('entrepreneur');
    const id = Number(params.id);
    const b = await body(req);
    const o = need(await one<any>('SELECT * FROM orders WHERE id=$1', [id]));
    if (o.status !== 'open') throw new ApiError(400, 'Bu sifariş təklif qəbul etmir');
    if (o.customer_id === u.id) throw new ApiError(400, 'Öz sifarişinizə təklif verə bilməzsiniz');
    const me = await one<any>('SELECT verification_status FROM users WHERE id=$1', [u.id]);
    if (o.require_verified && me.verification_status !== 'verified') throw new ApiError(403, 'Tenderdə iştirak üçün profiliniz təsdiqlənməlidir');
    const item = need(await one<any>('SELECT * FROM order_items WHERE id=$1 AND order_id=$2', [Number(b.order_item_id), id]), 'Maddə tapılmadı', 400);
    const qty = num(b.qty, 'Miqdar', { min: 1, int: true, max: item.qty });
    const price = num(b.unit_price, 'Vahid qiyməti', { min: 0.01 });
    await q(`INSERT INTO bids(order_id,order_item_id,entrepreneur_id,qty,unit_price,lead_days,note) VALUES ($1,$2,$3,$4,$5,$6,$7)
      ON CONFLICT (order_item_id, entrepreneur_id) DO UPDATE SET qty=EXCLUDED.qty, unit_price=EXCLUDED.unit_price, lead_days=EXCLUDED.lead_days, note=EXCLUDED.note, status='pending'`,
      [id, item.id, u.id, qty, price, num(b.lead_days, 'Müddət', { optional: true, min: 0, int: true }) ?? 5, str(b.note, 'Qeyd', { optional: true, max: 500 })]);
    await notify(o.customer_id, { title: 'Yeni təklif', body: `“${o.title}”: ${qty} ${item.unit} × ${price} ₼ (${u.full_name})`, link: `/panel/sifaris/${id}`, kind: 'order' });
    return { ok: true };
  }],

  ['POST', '/bids/:id/accept', async ({ params }) => {
    const u = await requireUser();
    return wf.acceptBid(Number(params.id), u.id);
  }],
  ['POST', '/bids/:id/reject', async ({ params }) => {
    const u = await requireUser();
    const b = need(await one<any>('SELECT b.*, o.customer_id, o.title FROM bids b JOIN orders o ON o.id=b.order_id WHERE b.id=$1', [Number(params.id)]));
    if (b.customer_id !== u.id) throw new ApiError(403, 'İcazə yoxdur');
    await q(`UPDATE bids SET status='rejected' WHERE id=$1`, [b.id]);
    await notify(b.entrepreneur_id, { title: 'Təklifiniz qəbul olunmadı', body: b.title, kind: 'info' });
    return { ok: true };
  }],

  // İcraçı payı
  ['GET', '/allocations/:id', async ({ params }) => {
    const u = await requireUser();
    const a = need(await one<any>(`SELECT a.*, o.title, o.description, o.deadline, o.quality_requirements, o.delivery_address, o.status AS order_status, o.customer_id, oi.name AS item_name, oi.unit,
      cu.full_name AS customer_name, cu.phone AS customer_phone, cu.rating_avg AS customer_rating, r.name AS region
      FROM allocations a JOIN orders o ON o.id=a.order_id JOIN order_items oi ON oi.id=a.order_item_id JOIN users cu ON cu.id=o.customer_id LEFT JOIN regions r ON r.id=o.delivery_region_id WHERE a.id=$1`, [Number(params.id)]), 'Tapılmadı');
    if (a.entrepreneur_id !== u.id && a.customer_id !== u.id && u.role !== 'admin') throw new ApiError(403, 'İcazə yoxdur');
    const contract = await one('SELECT id, number, status, signed_a_at, signed_b_at FROM contracts WHERE allocation_id=$1 AND status<>$2 ORDER BY id DESC LIMIT 1', [a.id, 'cancelled']);
    const payment = await one('SELECT * FROM payments WHERE allocation_id=$1 ORDER BY id DESC LIMIT 1', [a.id]);
    const qc = await q('SELECT * FROM quality_checks WHERE allocation_id=$1 ORDER BY id DESC', [a.id]);
    return { allocation: a, contract, payment, quality_checks: qc };
  }],

  ['POST', '/allocations/:id', async ({ req, params }) => {
    const u = await requireUser();
    const id = Number(params.id);
    const b = await body(req);
    switch (b.action) {
      case 'accept':
        return wf.respondAllocation(id, u.id, true);
      case 'decline':
        return wf.respondAllocation(id, u.id, false, str(b.reason, 'Səbəb', { optional: true, max: 300 }) ?? undefined);
      case 'progress':
        return wf.updateProgress(id, u.id, num(b.progress, 'İrəliləyiş', { min: 0, max: 100 }));
      case 'deliver':
        return wf.markDelivered(id, u.id);
      case 'qc':
        return wf.qualityCheck(id, u.id, { checklist: b.checklist ?? {}, sample_size: num(b.sample_size, 'Nümunə sayı', { min: 1, int: true }), defects: num(b.defects, 'Qüsurlu nümunə', { min: 0, int: true }), note: b.note });
      case 'alternative': {
        // İmtina edilmiş pay üçün alternativ icraçı tapılır
        const a = need(await one<any>('SELECT a.*, o.customer_id FROM allocations a JOIN orders o ON o.id=a.order_id WHERE a.id=$1', [id]));
        if (a.customer_id !== u.id) throw new ApiError(403, 'İcazə yoxdur');
        if (a.status !== 'declined') throw new ApiError(400, 'Alternativ yalnız imtina edilmiş pay üçün axtarılır');
        const plan = await planOrder(a.order_id, { onlyItemId: a.order_item_id, maxExecutors: 2 });
        if (!plan.items[0]?.rows.length) throw new ApiError(400, 'Hazırda uyğun alternativ icraçı tapılmadı');
        await q(`UPDATE allocations SET status='cancelled' WHERE id=$1`, [id]);
        const r = await applyPlan(a.order_id, u.id, plan);
        return { ...r, plan };
      }
      default:
        throw new ApiError(400, 'Naməlum əməliyyat');
    }
  }],
]);
