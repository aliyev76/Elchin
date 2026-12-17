import { q, one } from '../db';
import { notify } from '../notify';
import { ApiError } from '../http';

// ============================================================================
// AI Collective Order — böyük sifarişin sahibkarlar arasında optimal bölüşdürülməsi.
// 1) Uyğun namizədlər süzülür (sahə, verifikasiya, minimum reytinq).
// 2) Hər namizəd üçün son tarixə qədər real boş güc hesablanır (gündəlik güc × iş günü − cari öhdəliklər).
// 3) Çoxmeyarlı bal: qiymət 30%, reytinq 25%, vaxtında icra 20%, məsafə 15%, boş güc 10%.
// 4) Ən yüksək ballı icraçılar seçilir; həcm bal × gücə mütənasib, bir icraçıya düşən pay limitlə məhdudlaşdırılır.
// 5) Hər pay üçün yüklənmə əsasında gecikmə riski qiymətləndirilir.
// ============================================================================

export const WEIGHTS = { price: 0.3, rating: 0.25, reliability: 0.2, distance: 0.15, capacity: 0.1 };
const KM_RATE = 0.35; // reys başına 1 km üçün logistika xərci (AZN)
const TRUCK_LOAD = 400; // bir reysdə daşınan vahid

export type PlanRow = {
  entrepreneur_id: number;
  name: string;
  region: string;
  qty: number;
  unit_price: number;
  amount: number;
  daily_capacity: number;
  available: number;
  committed: number;
  distance_km: number;
  logistics_cost: number;
  rating: number;
  rating_count: number;
  on_time_rate: number;
  score: number;
  risk: 'low' | 'medium' | 'high';
  utilization: number;
  reasons: string[];
  from_bid: boolean;
};

export type ItemPlan = {
  item: { id: number; name: string; qty: number; unit: string; category: string; target_price: number | null };
  requested: number;
  rows: PlanRow[];
  allocated: number;
  shortage: number;
  candidates: number;
  rejected: { name: string; reason: string }[];
  amount: number;
  logistics: number;
};

export type OrderPlan = { order_id: number; deadline: string; workdays: number; items: ItemPlan[]; total: number; logistics: number; executors: number; risk: 'low' | 'medium' | 'high'; summary: string; weights: typeof WEIGHTS };

export function workdaysUntil(deadline: string, from = new Date()) {
  const end = new Date(deadline + 'T00:00:00');
  end.setDate(end.getDate() - 1); // 1 gün çatdırılma üçün ehtiyat
  let d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + 1);
  let n = 0;
  while (d <= end) {
    if (d.getDay() !== 0) n++; // bazar günü istisna
    d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
  }
  return n;
}

/** Ümumi say = sum; tam ədədli paylar `batch` addımı ilə, ən böyük qalıq üsulu. */
export function roundAllocation(targets: number[], caps: number[], total: number, batch: number) {
  const units = Math.floor(total / batch);
  const raw = targets.map((t) => t / batch);
  const capU = caps.map((c) => Math.floor(c / batch));
  const base = raw.map((r, i) => Math.min(Math.floor(r), capU[i]));
  let rem = units - base.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => ({ i, frac: r - Math.floor(r) })).sort((a, b) => b.frac - a.frac);
  let guard = 0;
  // Hədəflərin cəmi ümumi saydan çoxdursa, ən kiçik qalıqlı paylardan azaldılır
  for (const { i } of [...order].reverse()) {
    if (rem >= 0) break;
    const take = Math.min(base[i], -rem);
    base[i] -= take;
    rem += take;
  }
  while (rem > 0 && guard++ < 10000) {
    let progressed = false;
    for (const { i } of order) {
      if (rem <= 0) break;
      if (base[i] < capU[i]) {
        base[i]++;
        rem--;
        progressed = true;
      }
    }
    if (!progressed) break;
  }
  const out = base.map((b) => b * batch);
  // batch-a bölünməyən qalıq (məs. 1003 ədəd) ən böyük paya əlavə olunur
  const leftover = total - out.reduce((a, b) => a + b, 0);
  if (leftover > 0) {
    const i = out.map((v, i) => ({ v, i, room: caps[i] - v })).filter((x) => x.room >= leftover).sort((a, b) => b.v - a.v)[0]?.i;
    if (i !== undefined) out[i] += leftover;
  }
  return out;
}

/** Paylanma: bal × güc çəkisi ilə mütənasib, hər paya yuxarı hədd (water-filling). */
export function distribute(qty: number, weights: number[], caps: number[]) {
  const n = weights.length;
  const alloc = new Array(n).fill(0);
  let fixed = new Array(n).fill(false);
  let remaining = Math.min(qty, caps.reduce((a, b) => a + b, 0));
  for (let iter = 0; iter < n + 1 && remaining > 1e-9; iter++) {
    const free = weights.map((w, i) => (!fixed[i] ? w : 0));
    const sw = free.reduce((a, b) => a + b, 0);
    if (sw <= 0) break;
    let overflow = false;
    for (let i = 0; i < n; i++) {
      if (fixed[i]) continue;
      const share = (remaining * weights[i]) / sw;
      if (alloc[i] + share >= caps[i]) {
        overflow = true;
      }
    }
    if (!overflow) {
      for (let i = 0; i < n; i++) if (!fixed[i]) alloc[i] += (remaining * weights[i]) / sw;
      remaining = 0;
      break;
    }
    for (let i = 0; i < n; i++) {
      if (fixed[i]) continue;
      const share = (remaining * weights[i]) / sw;
      if (alloc[i] + share >= caps[i]) {
        remaining -= caps[i] - alloc[i];
        alloc[i] = caps[i];
        fixed[i] = true;
      }
    }
    fixed = fixed.slice();
  }
  return alloc;
}

export async function planOrder(orderId: number, opts: { exclude?: number[]; onlyItemId?: number; qtyOverride?: number; maxExecutors?: number; maxSharePct?: number } = {}): Promise<OrderPlan> {
  const order = await one<any>(`SELECT o.*, r.lat AS dlat, r.lng AS dlng, r.name AS region_name FROM orders o LEFT JOIN regions r ON r.id=o.delivery_region_id WHERE o.id=$1`, [orderId]);
  if (!order) throw new ApiError(404, 'Sifariş tapılmadı');
  const items = await q<any>('SELECT * FROM order_items WHERE order_id=$1 ORDER BY id', [orderId]);
  const workdays = Math.max(1, workdaysUntil(order.deadline));
  const maxEx = opts.maxExecutors ?? order.max_executors ?? 5;
  const maxSharePct = opts.maxSharePct ?? 40;
  const plans: ItemPlan[] = [];

  for (const item of items) {
    if (opts.onlyItemId && item.id !== opts.onlyItemId) continue;
    const already = await q<any>(`SELECT entrepreneur_id, qty, status FROM allocations WHERE order_item_id=$1`, [item.id]);
    const activeQty = already.filter((a) => !['declined', 'cancelled'].includes(a.status)).reduce((s, a) => s + a.qty, 0);
    const requested = opts.qtyOverride ?? (opts.onlyItemId ? item.qty - activeQty : item.qty);
    const excluded = new Set<number>([...(opts.exclude ?? []), ...already.map((a) => a.entrepreneur_id)]);
    if (!opts.onlyItemId) already.forEach((a) => excluded.delete(a.entrepreneur_id));

    const cands = await q<any>(
      `SELECT u.id, u.full_name, u.capacity_daily, u.rating_avg, u.rating_count, u.on_time_rate, u.verification_status, r.name AS region,
         km_between(u.lat, u.lng, $2, $3) AS dist,
         (SELECT min(p.price) FROM products p WHERE p.owner_id=u.id AND p.is_active AND (p.item_key=$4 OR $4 IS NULL) AND p.category=$1) AS price,
         (SELECT max(p.monthly_capacity) FROM products p WHERE p.owner_id=u.id AND p.is_active AND (p.item_key=$4 OR $4 IS NULL) AND p.category=$1) AS monthly_cap,
         (SELECT b.unit_price FROM bids b WHERE b.order_item_id=$5 AND b.entrepreneur_id=u.id AND b.status='pending') AS bid_price,
         COALESCE((SELECT sum(a.qty * (100 - a.progress) / 100.0) FROM allocations a WHERE a.entrepreneur_id=u.id AND a.status IN ('invited','accepted','in_progress','rework') AND a.order_id <> $6), 0) AS committed
       FROM users u LEFT JOIN regions r ON r.id=u.region_id
       WHERE u.role='entrepreneur' AND u.sector=$1 AND NOT u.is_blocked`,
      [item.category, order.dlat ?? 40.4, order.dlng ?? 49.85, item.item_key, item.id, orderId],
    );
    const rejected: { name: string; reason: string }[] = [];
    type C = (typeof cands)[number] & { unitPrice: number; daily: number; available: number };
    const pool: C[] = [];
    for (const c of cands) {
      if (excluded.has(c.id)) continue;
      if (order.require_verified && c.verification_status !== 'verified') {
        rejected.push({ name: c.full_name, reason: 'Profil təsdiqlənməyib' });
        continue;
      }
      if (order.min_rating > 0 && c.rating_count > 0 && c.rating_avg < order.min_rating) {
        rejected.push({ name: c.full_name, reason: `Reytinq ${Number(c.rating_avg).toFixed(1)} < tələb olunan ${order.min_rating}` });
        continue;
      }
      const unitPrice = Number(c.bid_price ?? c.price ?? item.target_price ?? 0);
      if (!unitPrice) {
        rejected.push({ name: c.full_name, reason: 'Bu məhsul üzrə qiymət yoxdur' });
        continue;
      }
      const daily = c.monthly_cap ? Math.max(c.capacity_daily || 0, Math.round(c.monthly_cap / 26)) : c.capacity_daily || 0;
      const available = Math.max(0, Math.floor(daily * workdays - Number(c.committed)));
      if (available <= 0) {
        rejected.push({ name: c.full_name, reason: 'Son tarixə qədər boş istehsal gücü yoxdur' });
        continue;
      }
      pool.push({ ...c, unitPrice, daily, available });
    }

    const minPrice = Math.min(...pool.map((c) => c.unitPrice));
    const maxDist = Math.max(1, ...pool.map((c) => Number(c.dist)));
    const perHead = requested / Math.max(1, maxEx);
    const scored = pool
      .map((c) => {
        const s = {
          price: minPrice / c.unitPrice,
          rating: c.rating_count > 0 ? Number(c.rating_avg) / 5 : 0.6,
          reliability: Number(c.on_time_rate),
          distance: 1 - Number(c.dist) / maxDist,
          capacity: Math.min(1, c.available / Math.max(1, perHead)),
        };
        const score = s.price * WEIGHTS.price + s.rating * WEIGHTS.rating + s.reliability * WEIGHTS.reliability + s.distance * WEIGHTS.distance + s.capacity * WEIGHTS.capacity;
        return { c, s, score };
      })
      .sort((a, b) => b.score - a.score);

    let selected = scored.slice(0, maxEx);
    // Güc çatmırsa, ən aşağı güclü namizədi daha böyük güclü ilə əvəz et
    const sumAvail = () => selected.reduce((s, x) => s + x.c.available, 0);
    for (const extra of scored.slice(maxEx)) {
      if (sumAvail() >= requested) break;
      const weakest = selected.reduce((m, x) => (x.c.available < m.c.available ? x : m), selected[0]);
      if (weakest && extra.c.available > weakest.c.available) selected = selected.map((x) => (x === weakest ? extra : x));
    }
    selected = selected.sort((a, b) => b.score - a.score);

    const cap = selected.length * (requested * maxSharePct) / 100 >= requested ? Math.ceil((requested * maxSharePct) / 100) : requested;
    const caps = selected.map((x) => Math.min(x.c.available, cap));
    const weights = selected.map((x) => x.score * Math.sqrt(x.c.available));
    const targets = distribute(requested, weights, caps);
    const batch = requested >= 200 ? 10 : 1;
    const totalAllocatable = Math.min(requested, caps.reduce((a, b) => a + b, 0));
    const qtys = roundAllocation(targets, caps, totalAllocatable, batch);

    const rows: PlanRow[] = [];
    selected.forEach((x, i) => {
      if (qtys[i] <= 0) return;
      const util = qtys[i] / x.c.available;
      const dist = Number(x.c.dist);
      const logistics = Math.round(dist * KM_RATE * Math.ceil(qtys[i] / TRUCK_LOAD) * 100) / 100;
      const reasons: string[] = [];
      if (x.s.price >= 0.97) reasons.push('Ən sərfəli qiymətlərdən biri');
      else reasons.push(`Qiymət minimumdan ${Math.round((1 / x.s.price - 1) * 100)}% yuxarı`);
      if (x.c.rating_count > 0) reasons.push(`Reytinq ${Number(x.c.rating_avg).toFixed(1)} (${x.c.rating_count} rəy)`);
      reasons.push(`Vaxtında icra ${Math.round(Number(x.c.on_time_rate) * 100)}%`);
      reasons.push(`Boş güc ${x.c.available} ${item.unit}`);
      if (dist < 60) reasons.push(`Yaxın məsafə (${Math.round(dist)} km)`);
      if (x.c.bid_price) reasons.push('Öz təklifi əsasında');
      rows.push({
        entrepreneur_id: x.c.id, name: x.c.full_name, region: x.c.region, qty: qtys[i], unit_price: x.c.unitPrice,
        amount: Math.round(qtys[i] * x.c.unitPrice * 100) / 100, daily_capacity: x.c.daily, available: x.c.available, committed: Math.round(Number(x.c.committed)),
        distance_km: Math.round(dist), logistics_cost: logistics, rating: Number(x.c.rating_avg), rating_count: x.c.rating_count, on_time_rate: Number(x.c.on_time_rate),
        score: Math.round(x.score * 1000) / 1000, risk: util < 0.6 ? 'low' : util < 0.85 ? 'medium' : 'high', utilization: Math.round(util * 100) / 100, reasons, from_bid: !!x.c.bid_price,
      });
    });
    for (const x of scored) if (!selected.includes(x)) rejected.push({ name: x.c.full_name, reason: `Bal daha aşağıdır (${x.score.toFixed(2)})` });
    const allocated = rows.reduce((s, r) => s + r.qty, 0);
    plans.push({
      item: { id: item.id, name: item.name, qty: item.qty, unit: item.unit, category: item.category, target_price: item.target_price },
      requested, rows, allocated, shortage: Math.max(0, requested - allocated), candidates: cands.length, rejected: rejected.slice(0, 12),
      amount: Math.round(rows.reduce((s, r) => s + r.amount, 0) * 100) / 100, logistics: Math.round(rows.reduce((s, r) => s + r.logistics_cost, 0) * 100) / 100,
    });
  }

  const total = Math.round(plans.reduce((s, p) => s + p.amount, 0) * 100) / 100;
  const logistics = Math.round(plans.reduce((s, p) => s + p.logistics, 0) * 100) / 100;
  const allRows = plans.flatMap((p) => p.rows);
  const executors = new Set(allRows.map((r) => r.entrepreneur_id)).size;
  const risk = allRows.some((r) => r.risk === 'high') ? 'high' : allRows.some((r) => r.risk === 'medium') ? 'medium' : 'low';
  const shortage = plans.reduce((s, p) => s + p.shortage, 0);
  const summary = shortage > 0
    ? `Mövcud güc ${shortage} vahid çatmır. İcraçı sayını artırın və ya son tarixi uzadın.`
    : `${plans.reduce((s, p) => s + p.allocated, 0)} vahid ${executors} sahibkar arasında bölüşdürüldü. ${workdays} iş günü ərzində icra olunur. Ümumi risk: ${risk === 'low' ? 'aşağı' : risk === 'medium' ? 'orta' : 'yüksək'}.`;
  return { order_id: orderId, deadline: order.deadline, workdays, items: plans, total, logistics, executors, risk, summary, weights: WEIGHTS };
}

/** Planı təsdiqləyir: icraçılara dəvət göndərilir. */
export async function applyPlan(orderId: number, customerId: number, plan: OrderPlan) {
  const order = await one<any>('SELECT * FROM orders WHERE id=$1', [orderId]);
  if (!order || order.customer_id !== customerId) throw new ApiError(403, 'Bu sifariş sizə məxsus deyil');
  if (!['open', 'allocated', 'contracting'].includes(order.status)) throw new ApiError(400, 'Bu mərhələdə bölgü dəyişdirilə bilməz');
  let created = 0;
  const dueDate = new Date(order.deadline + 'T00:00:00');
  dueDate.setDate(dueDate.getDate() - 1);
  for (const ip of plan.items) {
    for (const r of ip.rows) {
      const a = await q<{ id: number }>(
        `INSERT INTO allocations(order_id,order_item_id,entrepreneur_id,qty,unit_price,amount,distance_km,logistics_cost,score,risk,due_date,status,reason)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'invited',$12) RETURNING id`,
        [orderId, ip.item.id, r.entrepreneur_id, r.qty, r.unit_price, r.amount, r.distance_km, r.logistics_cost, r.score, r.risk, dueDate.toISOString().slice(0, 10), r.reasons.join(' · ')],
      );
      await q(`UPDATE bids SET status='accepted' WHERE order_item_id=$1 AND entrepreneur_id=$2 AND status='pending'`, [ip.item.id, r.entrepreneur_id]);
      await notify(r.entrepreneur_id, {
        title: 'Yeni sifariş dəvəti',
        body: `“${order.title}”: ${r.qty} ${ip.item.unit} × ${r.unit_price} ₼ = ${r.amount} ₼. Son tarix: ${order.deadline}.`,
        link: `/panel/icra/${a[0].id}`, kind: 'order', channels: ['sms', 'whatsapp'],
      });
      created++;
    }
  }
  await q(`UPDATE orders SET status='allocated' WHERE id=$1 AND status='open'`, [orderId]);
  return { created };
}
