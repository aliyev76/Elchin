import { register } from '../router';
import { q, one } from '@/lib/db';
import { body, str, num, ApiError, need } from '@/lib/http';
import { requireUser, getUser } from '@/lib/auth';
import { detectItemKey } from '@/lib/constants';
import { mapStats } from '@/lib/engine/analytics';
import { notify } from '@/lib/notify';

register([
  // ---------------------------------------------------------------- Kataloq (Hashtag Market)
  ['GET', '/products', async ({ url }) => {
    const s = url.searchParams;
    const me = await getUser();
    const mine = s.get('mine') === '1';
    if (mine && !me) throw new ApiError(401, 'Daxil olun');
    const conds: string[] = ['p.is_active OR p.owner_id=$1'];
    const params: unknown[] = [me?.id ?? 0];
    const add = (sql: string, v: unknown) => {
      params.push(v);
      conds.push(sql.replace('?', `$${params.length}`));
    };
    if (mine) add('p.owner_id = ?', me!.id);
    else conds.push(`u.role='entrepreneur' AND NOT u.is_blocked`);
    if (s.get('category')) add('p.category = ?', s.get('category'));
    if (s.get('region')) add('u.region_id = ?', Number(s.get('region')));
    if (s.get('q')) add('(p.name ILIKE ? OR p.description ILIKE ?)'.replace('?', `$${params.length + 1}`), `%${s.get('q')}%`);
    if (s.get('verified') === '1') conds.push(`u.verification_status='verified'`);
    if (s.get('min_rating')) add('u.rating_avg >= ?', Number(s.get('min_rating')));
    if (s.get('max_price')) add('p.price <= ?', Number(s.get('max_price')));
    const sort = { price: 'p.price ASC', price_desc: 'p.price DESC', rating: 'u.rating_avg DESC', new: 'p.created_at DESC' }[s.get('sort') ?? 'rating'] ?? 'u.rating_avg DESC';
    const limit = Math.min(100, Number(s.get('limit') ?? 60));
    const rows = await q(
      `SELECT p.*, u.full_name AS owner_name, u.rating_avg, u.rating_count, u.verification_status, r.name AS region, r.id AS region_id
       FROM products p JOIN users u ON u.id=p.owner_id LEFT JOIN regions r ON r.id=u.region_id
       WHERE (${conds[0]}) AND ${conds.slice(1).join(' AND ') || 'TRUE'} ORDER BY ${sort}, p.id LIMIT ${limit}`, params);
    return { items: rows };
  }],

  ['GET', '/products/:id', async ({ params }) => {
    const p = need(await one<any>(`SELECT p.*, u.full_name AS owner_name, u.rating_avg, u.rating_count, u.verification_status, u.on_time_rate, r.name AS region
      FROM products p JOIN users u ON u.id=p.owner_id LEFT JOIN regions r ON r.id=u.region_id WHERE p.id=$1`, [Number(params.id)]), 'Məhsul tapılmadı');
    const similar = await q(`SELECT p.id, p.name, p.price, p.unit, u.full_name AS owner_name, r.name AS region FROM products p JOIN users u ON u.id=p.owner_id LEFT JOIN regions r ON r.id=u.region_id
      WHERE p.item_key=$1 AND p.id<>$2 AND p.is_active ORDER BY p.price LIMIT 5`, [p.item_key, p.id]);
    return { product: p, similar };
  }],

  ['POST', '/products', async ({ req }) => {
    const u = await requireUser('entrepreneur');
    const b = await body(req);
    const name = str(b.name, 'Məhsulun adı', { min: 2, max: 120 });
    const r = await q<any>(
      `INSERT INTO products(owner_id,name,item_key,category,description,unit,price,wholesale_price,min_order,lead_days,monthly_capacity,delivery,certificates,image)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
      [u.id, name, b.item_key || detectItemKey(`${name} ${b.description ?? ''}`), b.category || u.sector, str(b.description, 'Təsvir', { optional: true, max: 1000 }), str(b.unit, 'Vahid'),
        num(b.price, 'Qiymət', { min: 0.01 }), num(b.wholesale_price, 'Topdan qiymət', { optional: true, min: 0 }), num(b.min_order, 'Minimum sifariş', { optional: true, min: 1, int: true }) ?? 1,
        num(b.lead_days, 'Hazırlanma müddəti', { optional: true, min: 0, int: true }) ?? 3, num(b.monthly_capacity, 'Aylıq güc', { optional: true, min: 0, int: true }) ?? 0,
        b.delivery || 'Özü aparır', b.certificates || null, b.category || u.sector],
    );
    return { product: r[0] };
  }],

  ['PATCH', '/products/:id', async ({ req, params }) => {
    const u = await requireUser('entrepreneur');
    const p = need(await one<any>('SELECT * FROM products WHERE id=$1', [Number(params.id)]));
    if (p.owner_id !== u.id) throw new ApiError(403, 'İcazə yoxdur');
    const b = await body(req);
    const r = await q<any>(
      `UPDATE products SET name=COALESCE($2,name), description=COALESCE($3,description), unit=COALESCE($4,unit), price=COALESCE($5,price), wholesale_price=COALESCE($6,wholesale_price),
        min_order=COALESCE($7,min_order), lead_days=COALESCE($8,lead_days), monthly_capacity=COALESCE($9,monthly_capacity), is_active=COALESCE($10,is_active), delivery=COALESCE($11,delivery)
       WHERE id=$1 RETURNING *`,
      [p.id, b.name ?? null, b.description ?? null, b.unit ?? null, b.price !== undefined ? num(b.price, 'Qiymət', { min: 0.01 }) : null, b.wholesale_price ?? null,
        b.min_order ?? null, b.lead_days ?? null, b.monthly_capacity ?? null, typeof b.is_active === 'boolean' ? b.is_active : null, b.delivery ?? null],
    );
    return { product: r[0] };
  }],

  ['DELETE', '/products/:id', async ({ params }) => {
    const u = await requireUser('entrepreneur');
    const r = await q('DELETE FROM products WHERE id=$1 AND owner_id=$2 RETURNING id', [Number(params.id), u.id]);
    if (!r.length) throw new ApiError(404, 'Məhsul tapılmadı');
    return { ok: true };
  }],

  // ---------------------------------------------------------------- Anbar
  ['GET', '/inventory', async () => {
    const u = await requireUser('entrepreneur');
    return { items: await q('SELECT *, (qty < min_qty) AS low FROM inventory WHERE user_id=$1 ORDER BY (qty < min_qty) DESC, name', [u.id]) };
  }],
  ['POST', '/inventory', async ({ req }) => {
    const u = await requireUser('entrepreneur');
    const b = await body(req);
    const name = str(b.name, 'Ad');
    const r = await q<any>('INSERT INTO inventory(user_id,name,item_key,qty,unit,min_qty,unit_cost) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *',
      [u.id, name, detectItemKey(name), num(b.qty, 'Miqdar', { min: 0 }), str(b.unit, 'Vahid'), num(b.min_qty, 'Minimum hədd', { min: 0 }), num(b.unit_cost, 'Vahid dəyəri', { optional: true, min: 0 }) ?? 0]);
    return { item: r[0] };
  }],
  ['PATCH', '/inventory/:id', async ({ req, params }) => {
    const u = await requireUser('entrepreneur');
    const b = await body(req);
    const cur = need(await one<any>('SELECT * FROM inventory WHERE id=$1 AND user_id=$2', [Number(params.id), u.id]));
    let qty = cur.qty;
    if (b.delta !== undefined) qty = Math.max(0, Number(cur.qty) + num(b.delta, 'Dəyişiklik'));
    if (b.qty !== undefined) qty = num(b.qty, 'Miqdar', { min: 0 });
    const r = await q<any>('UPDATE inventory SET qty=$3, min_qty=COALESCE($4,min_qty), unit_cost=COALESCE($5,unit_cost), updated_at=now() WHERE id=$1 AND user_id=$2 RETURNING *, (qty < min_qty) AS low',
      [cur.id, u.id, qty, b.min_qty ?? null, b.unit_cost ?? null]);
    if (r[0].low && !(Number(cur.qty) < Number(cur.min_qty))) await notify(u.id, { title: 'Xammal tükənir', body: `${cur.name}: ${qty} ${cur.unit} qaldı (minimum ${cur.min_qty}).`, link: '/panel/kataloq', kind: 'warning', channels: ['whatsapp'] });
    return { item: r[0] };
  }],
  ['DELETE', '/inventory/:id', async ({ params }) => {
    const u = await requireUser('entrepreneur');
    await q('DELETE FROM inventory WHERE id=$1 AND user_id=$2', [Number(params.id), u.id]);
    return { ok: true };
  }],

  // ---------------------------------------------------------------- İctimai profil
  ['GET', '/users/:id', async ({ params }) => {
    const p = need(await one<any>(`SELECT u.id, u.full_name, u.company_name, u.role, u.sector, u.verification_status, u.rating_avg, u.rating_count, u.on_time_rate, u.capacity_daily, u.equipment, u.created_at, r.name AS region
      FROM users u LEFT JOIN regions r ON r.id=u.region_id WHERE u.id=$1 AND u.role<>'admin'`, [Number(params.id)]), 'Profil tapılmadı');
    const products = await q('SELECT * FROM products WHERE owner_id=$1 AND is_active ORDER BY id', [p.id]);
    const reviews = await q(`SELECT rv.rating, rv.comment, rv.reply, rv.scores, rv.created_at, u.full_name AS from_name FROM reviews rv JOIN users u ON u.id=rv.from_user
      LEFT JOIN orders o ON o.id=rv.order_id WHERE rv.to_user=$1 AND NOT rv.hidden AND (rv.published OR o.completed_at < now() - interval '14 days') ORDER BY rv.created_at DESC LIMIT 20`, [p.id]);
    const [stats] = await q<any>(`SELECT count(*) FILTER (WHERE status='completed')::int AS completed FROM allocations WHERE entrepreneur_id=$1`, [p.id]);
    return { profile: p, products, reviews, completed_orders: stats.completed };
  }],

  // ---------------------------------------------------------------- Xəritə
  ['GET', '/map', async ({ url }) => {
    const me = await getUser();
    const detailed = url.searchParams.get('detailed') === '1' && me?.role === 'admin';
    return { regions: await mapStats(url.searchParams.get('sector'), { detailed }), detailed, synthetic_note: 'Tələbat indeksləri nümayiş üçün sintetik məlumatdır; sahibkar sayları platforma bazasından hesablanır.' };
  }],

  // ---------------------------------------------------------------- Əlaqə forması
  ['POST', '/contact', async ({ req }) => {
    const b = await body(req);
    if (b.website) return { ok: true }; // spam tələsi (görünməz sahə)
    const contact = str(b.contact, 'Əlaqə vasitəsi', { min: 5, max: 120 });
    if (!/^(\+?\d[\d\s-]{7,}|[^@\s]+@[^@\s]+\.[^@\s]+)$/.test(contact)) throw new ApiError(400, 'Telefon və ya e-poçt düzgün deyil');
    await q('INSERT INTO contact_requests(name,contact,kind,note) VALUES ($1,$2,$3,$4)', [str(b.name, 'Ad, soyad', { min: 2, max: 80 }), contact, str(b.kind, 'Sorğu növü'), str(b.note, 'Qeyd', { optional: true, max: 500 })]);
    const admins = await q<any>(`SELECT id FROM users WHERE role='admin'`);
    for (const a of admins) await notify(a.id, { title: 'Yeni müraciət', body: `${b.name} — ${b.kind}`, link: '/panel/admin/muracietler', kind: 'info' });
    return { ok: true };
  }],

  // ---------------------------------------------------------------- Bildirişlər
  ['GET', '/notifications', async () => {
    const u = await requireUser();
    const items = await q('SELECT * FROM notifications WHERE user_id=$1 ORDER BY created_at DESC LIMIT 60', [u.id]);
    const [c] = await q<any>('SELECT count(*)::int AS n FROM notifications WHERE user_id=$1 AND NOT read', [u.id]);
    return { items, unread: c.n };
  }],
  ['PATCH', '/notifications', async ({ req }) => {
    const u = await requireUser();
    const b = await body(req);
    if (b.id) await q('UPDATE notifications SET read=true WHERE id=$1 AND user_id=$2', [b.id, u.id]);
    else await q('UPDATE notifications SET read=true WHERE user_id=$1', [u.id]);
    return { ok: true };
  }],
  ['GET', '/messages', async () => {
    const u = await requireUser();
    return { items: await q('SELECT * FROM message_log WHERE user_id=$1 ORDER BY id DESC LIMIT 30', [u.id]) };
  }],
]);
