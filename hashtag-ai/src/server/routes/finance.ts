import { register, csv } from '../router';
import { q, one } from '@/lib/db';
import { body, str, num, ApiError, need } from '@/lib/http';
import { requireUser } from '@/lib/auth';
import { detectItemKey } from '@/lib/constants';
import { financeSummary, forecast } from '@/lib/engine/analytics';

const TYPES = ['income', 'expense', 'debt_given', 'debt_taken'];

register([
  ['GET', '/finance/transactions', async ({ url }) => {
    const u = await requireUser();
    const s = url.searchParams;
    const params: unknown[] = [u.id];
    const conds = ['user_id=$1'];
    if (s.get('type')) {
      params.push(s.get('type'));
      conds.push(`type=$${params.length}`);
    }
    if (s.get('month')) {
      params.push(s.get('month'));
      conds.push(`to_char(tx_date,'YYYY-MM')=$${params.length}`);
    }
    if (s.get('q')) {
      params.push(`%${s.get('q')}%`);
      conds.push(`(description ILIKE $${params.length} OR item ILIKE $${params.length} OR category ILIKE $${params.length} OR counterparty ILIKE $${params.length})`);
    }
    if (s.get('category')) {
      params.push(s.get('category'));
      conds.push(`category=$${params.length}`);
    }
    const rows = await q(`SELECT * FROM transactions WHERE ${conds.join(' AND ')} ORDER BY tx_date DESC, id DESC LIMIT 300`, params);
    return { items: rows };
  }],

  ['POST', '/finance/transactions', async ({ req }) => {
    const u = await requireUser();
    const b = await body(req);
    const type = str(b.type, 'Növ');
    if (!TYPES.includes(type)) throw new ApiError(400, 'Əməliyyat növü yanlışdır');
    const amount = num(b.amount, 'Məbləğ', { min: 0.01, max: 10_000_000 });
    const item = str(b.item, 'Məhsul', { optional: true, max: 120 });
    const r = await q<any>(
      `INSERT INTO transactions(user_id,type,category,amount,qty,unit,item,item_key,counterparty,description,tx_date,due_date,source)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,COALESCE($11::date,CURRENT_DATE),$12,$13) RETURNING *`,
      [u.id, type, str(b.category, 'Kateqoriya', { optional: true }) ?? 'Digər', amount, num(b.qty, 'Miqdar', { optional: true, min: 0 }), b.unit || null, item,
        b.item_key || detectItemKey(`${item ?? ''} ${b.description ?? ''}`), b.counterparty || null, str(b.description, 'Qeyd', { optional: true, max: 500 }), b.tx_date || null, b.due_date || null, b.source === 'ai' ? 'ai' : 'manual'],
    );
    // Xammal alışı anbara avtomatik əlavə olunur
    if (type === 'expense' && r[0].item_key && r[0].qty) {
      await q(`UPDATE inventory SET qty = qty + $3, unit_cost=$4, updated_at=now() WHERE user_id=$1 AND item_key=$2`, [u.id, r[0].item_key, r[0].qty, Math.round((amount / Number(r[0].qty)) * 100) / 100]);
    }
    return { item: r[0] };
  }],

  ['PATCH', '/finance/transactions/:id', async ({ req, params }) => {
    const u = await requireUser();
    const b = await body(req);
    const t = need(await one<any>('SELECT * FROM transactions WHERE id=$1 AND user_id=$2', [Number(params.id), u.id]));
    const r = await q<any>('UPDATE transactions SET settled=COALESCE($2,settled), amount=COALESCE($3,amount), category=COALESCE($4,category), description=COALESCE($5,description) WHERE id=$1 RETURNING *',
      [t.id, typeof b.settled === 'boolean' ? b.settled : null, b.amount !== undefined ? num(b.amount, 'Məbləğ', { min: 0.01 }) : null, b.category ?? null, b.description ?? null]);
    // Borc qaytarıldıqda gəlir/xərc kimi qeyd olunur
    if (b.settled === true && !t.settled && ['debt_given', 'debt_taken'].includes(t.type)) {
      await q(`INSERT INTO transactions(user_id,type,category,amount,counterparty,description) VALUES ($1,$2,$3,$4,$5,$6)`,
        [u.id, t.type === 'debt_given' ? 'income' : 'expense', t.type === 'debt_given' ? 'Satış' : 'Digər', t.amount, t.counterparty, `Borc bağlandı: ${t.description ?? ''}`]);
    }
    return { item: r[0] };
  }],

  ['DELETE', '/finance/transactions/:id', async ({ params }) => {
    const u = await requireUser();
    const r = await q(`DELETE FROM transactions WHERE id=$1 AND user_id=$2 AND source<>'payment' RETURNING id`, [Number(params.id), u.id]);
    if (!r.length) throw new ApiError(400, 'Platforma ödənişindən yaranan qeyd silinə bilməz');
    return { ok: true };
  }],

  ['GET', '/finance/summary', async ({ url }) => {
    const u = await requireUser();
    return financeSummary(u.id, url.searchParams.get('month') ?? undefined);
  }],

  ['GET', '/forecast', async () => {
    const u = await requireUser('entrepreneur');
    return forecast(u.id);
  }],

  ['GET', '/finance/report', async ({ url }) => {
    const u = await requireUser();
    const month = url.searchParams.get('month') ?? new Date().toISOString().slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(month)) throw new ApiError(400, 'Ay formatı YYYY-MM olmalıdır');
    const rows = await q<any>(`SELECT tx_date AS tarix, CASE type WHEN 'income' THEN 'Gəlir' WHEN 'expense' THEN 'Xərc' WHEN 'debt_given' THEN 'Verilən borc' ELSE 'Alınan borc' END AS nov,
      category AS kateqoriya, item AS mehsul, qty AS miqdar, unit AS vahid, amount AS mebleg, counterparty AS terefdas, description AS qeyd
      FROM transactions WHERE user_id=$1 AND to_char(tx_date,'YYYY-MM')=$2 ORDER BY tx_date`, [u.id, month]);
    if (url.searchParams.get('format') === 'csv') return csv(rows, `hashtag-maliyye-${month}.csv`);
    return { month, rows, summary: await financeSummary(u.id, month) };
  }],
]);
