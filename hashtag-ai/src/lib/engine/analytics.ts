import { q, one } from '../db';
import { sectorName } from '../constants';

// Maliyyə xülasəsi, proqnoz, qiymət analitikası, biznes əkizi, B2B uyğunlaşdırma, fürsət radarı, resurs paylaşımı və regional statistika.

// ---------------------------------------------------------------- Maliyyə
export async function financeSummary(userId: number, month?: string) {
  const m = month ?? new Date().toISOString().slice(0, 7);
  const [cur] = await q<any>(
    `SELECT COALESCE(sum(amount) FILTER (WHERE type='income'),0) AS income, COALESCE(sum(amount) FILTER (WHERE type='expense'),0) AS expense,
            count(*) FILTER (WHERE type='income')::int AS sales_count
     FROM transactions WHERE user_id=$1 AND to_char(tx_date,'YYYY-MM')=$2`, [userId, m]);
  const series = await q<any>(
    `SELECT to_char(date_trunc('month', tx_date),'YYYY-MM') AS month, COALESCE(sum(amount) FILTER (WHERE type='income'),0) AS income, COALESCE(sum(amount) FILTER (WHERE type='expense'),0) AS expense
     FROM transactions WHERE user_id=$1 AND tx_date >= date_trunc('month', CURRENT_DATE) - interval '5 months' GROUP BY 1 ORDER BY 1`, [userId]);
  const byCat = await q<any>(`SELECT category, sum(amount) AS total FROM transactions WHERE user_id=$1 AND type='expense' AND to_char(tx_date,'YYYY-MM')=$2 GROUP BY 1 ORDER BY 2 DESC`, [userId, m]);
  const debts = await q<any>(`SELECT * FROM transactions WHERE user_id=$1 AND type IN ('debt_given','debt_taken') AND NOT settled ORDER BY due_date NULLS LAST`, [userId]);
  const u = await one<any>('SELECT monthly_target FROM users WHERE id=$1', [userId]);
  const profit = Number(cur.income) - Number(cur.expense);
  return {
    month: m, income: Number(cur.income), expense: Number(cur.expense), profit, sales_count: cur.sales_count,
    target: Number(u?.monthly_target ?? 0), target_pct: u?.monthly_target ? Math.round((Number(cur.income) / Number(u.monthly_target)) * 100) : null,
    series: series.map((s) => ({ ...s, profit: Number(s.income) - Number(s.expense) })), by_category: byCat, debts,
  };
}

// ---------------------------------------------------------------- Tələbat proqnozu
// Son aylar üzrə orta satış × mövsümi əmsal. Əmsallar sahə üzrə bayram təqviminə əsaslanır.
const SEASONAL: Record<string, number[]> = {
  sirniyyat: [1.0, 1.1, 2.0, 1.0, 0.9, 0.9, 0.9, 0.9, 1.0, 1.0, 1.1, 1.5],
  derzilik: [0.9, 0.9, 1.1, 1.0, 1.0, 1.0, 1.4, 1.6, 1.1, 0.9, 0.9, 1.1],
  aricilik: [1.1, 1.0, 1.0, 0.9, 0.9, 0.9, 1.0, 1.2, 1.2, 1.1, 1.1, 1.3],
  default: [1, 1, 1.1, 1, 1, 1, 1, 1, 1, 1, 1, 1.2],
};
const MONTHS = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'İyun', 'İyul', 'Avqust', 'Sentyabr', 'Oktyabr', 'Noyabr', 'Dekabr'];

export async function forecast(userId: number) {
  const u = await one<any>('SELECT sector FROM users WHERE id=$1', [userId]);
  const s = SEASONAL[u?.sector] ?? SEASONAL.default;
  const hist = await q<any>(
    `SELECT EXTRACT(MONTH FROM date_trunc('month', tx_date))::int AS m, sum(amount) AS income FROM transactions
     WHERE user_id=$1 AND type='income' AND source<>'payment' AND tx_date >= date_trunc('month', CURRENT_DATE) - interval '6 months' AND tx_date < date_trunc('month', CURRENT_DATE) GROUP BY 1`, [userId]);
  // Mövsümi təsirdən təmizlənmiş baza səviyyəsi
  const base = hist.length ? hist.reduce((acc, h) => acc + Number(h.income) / s[h.m - 1], 0) / hist.length : 0;
  const now = new Date();
  const out = [1, 2, 3].map((k) => {
    const d = new Date(now.getFullYear(), now.getMonth() + k, 1);
    const f = s[d.getMonth()];
    return { month: `${MONTHS[d.getMonth()]} ${d.getFullYear()}`, income: Math.round(base * f), factor: f, note: f >= 1.4 ? 'Yüksək mövsüm — xammal ehtiyatını artırın' : f <= 0.9 ? 'Sakit dövr — marketinqə diqqət' : 'Normal dövr' };
  });
  return { base: Math.round(base), months: out, confidence: hist.length >= 5 ? 'orta' : 'aşağı', basis: `${hist.length} aylıq satış tarixçəsi və ${sectorName(u?.sector)} üçün mövsümi təqvim` };
}

// ---------------------------------------------------------------- Qiymət analitiki
export type PricingInput = { item_key?: string; unit?: string; batch_qty: number; materials: number; packaging: number; labor_hours: number; hourly_rate: number; energy: number; transport: number; overhead: number; margin_pct: number; region_id?: number | null };

export async function pricing(userId: number, i: PricingInput) {
  const qty = Math.max(1, i.batch_qty);
  const labor = i.labor_hours * i.hourly_rate;
  const total = i.materials + i.packaging + labor + i.energy + i.transport + i.overhead;
  const unitCost = total / qty;
  const regionId = i.region_id ?? (await one<any>('SELECT region_id FROM users WHERE id=$1', [userId]))?.region_id;
  let market: any = null;
  if (i.item_key) {
    const params = [i.item_key, i.unit ?? null, userId];
    const regional = await one<any>(`SELECT count(*)::int AS n, avg(price) AS avg, min(price) AS min, max(price) AS max, percentile_cont(0.5) WITHIN GROUP (ORDER BY price) AS median
      FROM products p JOIN users u ON u.id=p.owner_id WHERE p.item_key=$1 AND ($2::text IS NULL OR p.unit=$2) AND p.owner_id<>$3 AND p.is_active AND u.region_id=$4`, [...params, regionId]);
    const national = await one<any>(`SELECT count(*)::int AS n, avg(price) AS avg, min(price) AS min, max(price) AS max, percentile_cont(0.5) WITHIN GROUP (ORDER BY price) AS median
      FROM products p WHERE p.item_key=$1 AND ($2::text IS NULL OR p.unit=$2) AND p.owner_id<>$3 AND p.is_active`, params);
    market = regional && regional.n >= 3 ? { scope: 'region', ...regional } : national && national.n > 0 ? { scope: 'national', ...national, regional_n: regional?.n ?? 0 } : null;
  }
  const minPrice = unitCost;
  let recommended = unitCost * (1 + i.margin_pct / 100);
  let note = `Maya dəyəri üzərinə ${i.margin_pct}% gəlir marjası.`;
  if (market?.median) {
    const med = Number(market.median);
    if (recommended < med * 0.85) {
      recommended = Math.max(recommended, med * 0.92);
      note = `Bazarda orta qiymət ${med.toFixed(2)} ₼-dır. Qiyməti bir az qaldırsanız, müştərini itirmədən daha çox qazanarsınız.`;
    } else if (recommended > Number(market.max) || recommended > med * 1.15) {
      note = `Tövsiyə olunan qiymət bazar medianından ${Math.round((recommended / med - 1) * 100)}% yüksəkdir${recommended > Number(market.max) ? ` və ən baha satıcıdan (${Number(market.max).toFixed(2)} ₼) da yuxarıdır` : ''}. Ya xərcləri azaldın (xammalı daha ucuz təchizatçıdan alın), ya da məhsulu premium kimi təqdim edin.`;
    } else note = `Qiymət bazar diapazonuna uyğundur (median ${med.toFixed(2)} ₼).`;
  }
  const n = market?.n ?? 0;
  const confidence = n >= 8 ? 'yüksək' : n >= 3 ? 'orta' : 'aşağı';
  return {
    breakdown: { materials: i.materials, packaging: i.packaging, labor, energy: i.energy, transport: i.transport, overhead: i.overhead, total },
    unit_cost: round2(unitCost), min_price: round2(minPrice), recommended: round2(recommended), range: [round2(recommended * 0.95), round2(recommended * 1.08)],
    margin_per_unit: round2(recommended - unitCost), market: market ? { ...market, avg: round2(market.avg), median: round2(market.median), min: round2(market.min), max: round2(market.max) } : null,
    confidence, confidence_basis: market ? `${market.scope === 'region' ? 'Sizin rayonda' : 'Ölkə üzrə'} ${n} satıcının qiymətinə əsaslanır` : 'Bu məhsul üzrə bazar məlumatı yoxdur — yalnız xərclərinizə əsaslanır',
    note,
  };
}
const round2 = (n: number) => Math.round(Number(n) * 100) / 100;

// ---------------------------------------------------------------- Biznes əkizi
export type TwinInput = { investment: number; capacity_increase_pct: number; demand_capture_pct: number; extra_monthly_cost: number; price_change_pct: number };

export async function twinBaseline(userId: number) {
  const r = await one<any>(
    `SELECT COALESCE(sum(amount) FILTER (WHERE type='income'),0)/3.0 AS revenue, COALESCE(sum(amount) FILTER (WHERE type='expense'),0)/3.0 AS cost
     FROM transactions WHERE user_id=$1 AND tx_date >= date_trunc('month', CURRENT_DATE) - interval '3 months' AND tx_date < date_trunc('month', CURRENT_DATE)`, [userId]);
  const revenue = Math.round(Number(r.revenue));
  const cost = Math.round(Number(r.cost));
  return { revenue, cost, profit: revenue - cost, variable_ratio: revenue > 0 ? Math.min(0.85, cost / revenue) : 0.6 };
}

export function simulateTwin(base: { revenue: number; cost: number; variable_ratio: number }, i: TwinInput) {
  const scenarios = [
    { key: 'pessimist', label: 'Pessimist', factor: 0.5 },
    { key: 'real', label: 'Real', factor: 0.8 },
    { key: 'optimist', label: 'Optimist', factor: 1.1 },
  ].map((s) => {
    const volumeGrowth = (i.capacity_increase_pct / 100) * (i.demand_capture_pct / 100) * s.factor;
    const priceF = 1 + i.price_change_pct / 100;
    const priceElasticity = 1 - Math.max(0, i.price_change_pct) / 100 * 0.6; // qiymət artımı həcmi bir qədər azaldır
    const revenue = base.revenue * (1 + volumeGrowth) * priceF * priceElasticity;
    const variable = base.revenue * base.variable_ratio * (1 + volumeGrowth) * priceElasticity;
    const fixed = base.cost - base.revenue * base.variable_ratio;
    const cost = variable + Math.max(0, fixed) + i.extra_monthly_cost;
    const profit = revenue - cost;
    const extra = profit - (base.revenue - base.cost);
    const payback = extra > 0 ? Math.ceil(i.investment / extra) : null;
    let cum = -i.investment;
    const cashflow = Array.from({ length: 12 }, (_, m) => {
      cum += extra;
      return { month: m + 1, cumulative: Math.round(cum) };
    });
    return { ...s, revenue: Math.round(revenue), cost: Math.round(cost), profit: Math.round(profit), extra_profit: Math.round(extra), payback_months: payback, cashflow };
  });
  const real = scenarios[1];
  const verdict = real.payback_months && real.payback_months <= 12
    ? `Real ssenaridə investisiya ${real.payback_months} ayda özünü ödəyir. Qərar sərfəli görünür.`
    : real.payback_months ? `Özünüödəmə müddəti ${real.payback_months} aydır — risk yüksəkdir, kiçik addımla başlamağı düşünün.` : 'Bu fərziyyələrlə əlavə qazanc yaranmır. Tələbatı artırmadan investisiya etmək tövsiyə olunmur.';
  return { scenarios, verdict };
}

// ---------------------------------------------------------------- B2B uyğunlaşdırma
export async function b2bMatches(userId: number) {
  const me = await one<any>('SELECT id, lat, lng, sector FROM users WHERE id=$1', [userId]);
  // 1) Daha sərfəli təchizatçılar: son 90 gündə aldığım xammal
  const buys = await q<any>(
    `SELECT item_key, max(item) AS item, sum(qty) AS qty, sum(amount) AS amount, max(unit) AS unit, count(DISTINCT to_char(tx_date,'YYYY-MM'))::int AS months
     FROM transactions WHERE user_id=$1 AND type='expense' AND item_key IS NOT NULL AND qty > 0
       AND tx_date >= date_trunc('month', CURRENT_DATE) - interval '3 months' AND tx_date < date_trunc('month', CURRENT_DATE) GROUP BY item_key`, [userId]);
  const suppliers: any[] = [];
  for (const b of buys) {
    const myPrice = Number(b.amount) / Number(b.qty);
    const monthlyQty = Number(b.qty) / 3; // son 3 tam ayın ortalaması
    const offers = await q<any>(
      `SELECT p.id AS product_id, p.name AS product, p.price, p.unit, u.id AS user_id, u.full_name, u.rating_avg, u.rating_count, u.verification_status, r.name AS region,
         km_between($2,$3,u.lat,u.lng) AS dist,
         (SELECT status FROM b2b_connections c WHERE c.from_user=$1 AND c.to_user=u.id AND c.item_key=$4) AS conn
       FROM products p JOIN users u ON u.id=p.owner_id LEFT JOIN regions r ON r.id=u.region_id
       WHERE p.item_key=$4 AND p.unit=$5 AND p.is_active AND u.id<>$1 AND p.price < $6 AND km_between($2,$3,u.lat,u.lng) < 150
       ORDER BY p.price ASC, dist ASC LIMIT 3`, [userId, me.lat, me.lng, b.item_key, b.unit, myPrice]);
    for (const o of offers) {
      const saving = Math.round((myPrice - Number(o.price)) * monthlyQty);
      const logistics = Math.round(Number(o.dist) * 0.35 * 2);
      suppliers.push({
        ...o, item: b.item, item_key: b.item_key, my_price: round2(myPrice), monthly_qty: Math.round(monthlyQty), saving, logistics_estimate: logistics, net_saving: saving - logistics, dist: Math.round(Number(o.dist) * 10) / 10,
        message: `Siz hazırda 1 ${b.unit} ${b.item.toLocaleLowerCase('az')} üçün ${round2(myPrice)} ₼ ödəyirsiniz. Sizdən ${Math.round(Number(o.dist))} km məsafədə ${o.full_name} eyni məhsulu ${o.price} ₼-a təklif edir. Ayda ${Math.round(monthlyQty)} ${b.unit} alışda çatdırılma xərci nəzərə alınmadan ${saving} ₼ qənaət edə bilərsiniz.`,
      });
    }
  }
  suppliers.sort((a, b) => b.saving - a.saving);
  // 2) Potensial alıcılar: mənim satdığım məhsulu daha baha alan sahibkarlar
  const mine = await q<any>(`SELECT DISTINCT ON (item_key, unit) item_key, unit, price, name FROM products WHERE owner_id=$1 AND is_active AND item_key IS NOT NULL ORDER BY item_key, unit, price`, [userId]);
  const buyers: any[] = [];
  for (const p of mine) {
    const rows = await q<any>(
      `SELECT u.id AS user_id, u.full_name, r.name AS region, sum(t.qty) AS qty, sum(t.amount)/NULLIF(sum(t.qty),0) AS their_price, km_between($2,$3,u.lat,u.lng) AS dist,
         (SELECT status FROM b2b_connections c WHERE c.from_user=$1 AND c.to_user=u.id AND c.item_key=$4) AS conn
       FROM transactions t JOIN users u ON u.id=t.user_id LEFT JOIN regions r ON r.id=u.region_id
       WHERE t.type='expense' AND t.item_key=$4 AND t.unit=$5 AND t.user_id<>$1 AND t.tx_date >= CURRENT_DATE - 90 AND t.qty>0
       GROUP BY u.id, r.name HAVING sum(t.amount)/NULLIF(sum(t.qty),0) > $6 AND km_between($2,$3,u.lat,u.lng) < 200 ORDER BY dist LIMIT 5`,
      [userId, me.lat, me.lng, p.item_key, p.unit, p.price]);
    for (const r of rows) buyers.push({ ...r, item_key: p.item_key, product: p.name, my_price: Number(p.price), their_price: round2(r.their_price), dist: Math.round(Number(r.dist)), monthly_qty: Math.round(Number(r.qty) / 3), potential: Math.round((Number(r.qty) / 3) * Number(p.price)) });
  }
  const connections = await q<any>(
    `SELECT c.*, uf.full_name AS from_name, ut.full_name AS to_name, uf.phone AS from_phone, ut.phone AS to_phone FROM b2b_connections c JOIN users uf ON uf.id=c.from_user JOIN users ut ON ut.id=c.to_user
     WHERE c.from_user=$1 OR c.to_user=$1 ORDER BY c.created_at DESC`, [userId]);
  return { suppliers, buyers, connections };
}

// ---------------------------------------------------------------- Resurs paylaşımı
export async function resourceBoard(userId: number) {
  const me = await one<any>('SELECT id, lat, lng, sector, capacity_daily FROM users WHERE id=$1', [userId]);
  const load = await one<any>(`SELECT COALESCE(sum(qty * (100-progress)/100.0),0) AS open_qty FROM allocations WHERE entrepreneur_id=$1 AND status IN ('accepted','in_progress','rework','invited')`, [userId]);
  const monthlyCap = (me.capacity_daily || 0) * 26;
  const free = Math.max(0, Math.round(monthlyCap - Number(load.open_qty)));
  const posts = await q<any>(
    `SELECT p.*, u.full_name, r.name AS region, km_between($2,$3,u.lat,u.lng) AS dist, (p.user_id = $1::int) AS mine,
       (SELECT count(*)::int FROM resource_deals d WHERE d.post_id=p.id) AS deals
     FROM resource_posts p JOIN users u ON u.id=p.user_id LEFT JOIN regions r ON r.id=u.region_id WHERE p.status='open' ORDER BY (p.sector=$4) DESC, dist ASC`, [userId, me.lat, me.lng, me.sector]);
  const matches = posts.filter((p) => p.user_id !== userId && p.kind === 'request' && p.sector === me.sector && Number(p.dist) < 150);
  const deals = await q<any>(
    `SELECT d.*, p.title, p.unit, up.full_name AS provider_name, ur.full_name AS requester_name, up.phone AS provider_phone, ur.phone AS requester_phone
     FROM resource_deals d JOIN resource_posts p ON p.id=d.post_id JOIN users up ON up.id=d.provider_id JOIN users ur ON ur.id=d.requester_id WHERE d.provider_id=$1 OR d.requester_id=$1 ORDER BY d.created_at DESC`, [userId]);
  return { capacity: { daily: me.capacity_daily, monthly: monthlyCap, committed: Math.round(Number(load.open_qty)), free, utilization: monthlyCap ? Math.round((Number(load.open_qty) / monthlyCap) * 100) : 0 }, posts: posts.map((p) => ({ ...p, dist: Math.round(Number(p.dist)) })), matches: matches.map((p) => ({ ...p, dist: Math.round(Number(p.dist)) })), deals };
}

// ---------------------------------------------------------------- Fürsət radarı
export async function radar(userId: number) {
  const me = await one<any>('SELECT id, region_id, sector, lat, lng FROM users WHERE id=$1', [userId]);
  const ext = await q<any>(
    `SELECT o.*, r.name AS region, km_between($3,$4,r.lat,r.lng) AS dist, a.status AS my_status, a.offer_text
     FROM opportunities o LEFT JOIN regions r ON r.id=o.region_id LEFT JOIN opportunity_actions a ON a.opportunity_id=o.id AND a.user_id=$5
     WHERE (o.deadline IS NULL OR o.deadline >= CURRENT_DATE) AND (o.sector=$1 OR o.region_id=$2)`, [me.sector, me.region_id, me.lat, me.lng, userId]);
  const internal = await q<any>(
    `SELECT o.id, o.title, o.description, o.deadline, o.budget AS value_estimate, o.type, r.name AS region, km_between($2,$3,r.lat,r.lng) AS dist
     FROM orders o LEFT JOIN regions r ON r.id=o.delivery_region_id WHERE o.status='open' AND o.customer_id<>$4 AND EXISTS (SELECT 1 FROM order_items oi WHERE oi.order_id=o.id AND oi.category=$1)`, [me.sector, me.lat, me.lng, userId]);
  const scoreOf = (o: any) => {
    let s = 0;
    if (o.sector === me.sector) s += 45;
    if (o.region_id === me.region_id) s += 30;
    else if (Number(o.dist) < 100) s += 15;
    const days = o.deadline ? (new Date(o.deadline).getTime() - Date.now()) / 86400000 : 60;
    if (days < 30) s += 15;
    if (Number(o.value_estimate) > 1000) s += 10;
    return Math.min(100, Math.round(s));
  };
  const KIND: Record<string, string> = { festival: 'Tədbir', hotel: 'Satınalma sorğusu', corporate: 'Korporativ tələbat', season: 'Mövsümi tələbat', restaurant: 'Yeni müəssisə', export: 'Topdan alıcı' };
  const items = [
    ...ext.map((o) => ({ id: o.id, source_type: 'external', kind: KIND[o.kind] ?? o.kind, title: o.title, description: o.description, region: o.region, deadline: o.deadline, value: o.value_estimate, source: o.source, dist: Math.round(Number(o.dist)), relevance: scoreOf(o), my_status: o.my_status, offer_text: o.offer_text })),
    ...internal.map((o) => ({ id: o.id, source_type: 'platform', kind: o.type === 'collective' ? 'Kollektiv sifariş' : 'Açıq tender', title: o.title, description: o.description, region: o.region, deadline: o.deadline, value: o.value_estimate, source: 'Hashtag platforması', dist: Math.round(Number(o.dist)), relevance: Math.min(100, 60 + (Number(o.dist) < 100 ? 20 : 5) + 15), my_status: null, offer_text: null })),
  ].sort((a, b) => b.relevance - a.relevance);
  return { items };
}

// ---------------------------------------------------------------- Regional tələbat xəritəsi
export async function mapStats(sector?: string | null, opts: { detailed?: boolean } = {}) {
  const rows = await q<any>(
    `SELECT r.id, r.code, r.name, r.econ_region,
       (SELECT count(*)::int FROM users u WHERE u.region_id=r.id AND u.role='entrepreneur' AND ($1::text IS NULL OR u.sector=$1)) AS entrepreneurs,
       (SELECT count(*)::int FROM users u WHERE u.region_id=r.id AND u.role='entrepreneur' AND u.is_self_employed) AS self_employed,
       (SELECT round(avg(demand_index))::int FROM region_demand d WHERE d.region_id=r.id AND ($1::text IS NULL OR d.sector=$1)) AS demand,
       (SELECT count(*)::int FROM orders o WHERE o.delivery_region_id=r.id AND o.status NOT IN ('cancelled','draft')) AS orders,
       (SELECT COALESCE(sum(p.amount),0) FROM payments p JOIN users u ON u.id=p.payee_id WHERE u.region_id=r.id AND p.status='released') AS turnover
     FROM regions r ORDER BY r.name`, [sector || null]);
  const top = await q<any>(
    `SELECT u.region_id, u.sector, count(*)::int AS n FROM users u WHERE u.role='entrepreneur' GROUP BY 1,2 ORDER BY 1, 3 DESC`);
  const demandTop = await q<any>(`SELECT region_id, sector, demand_index, trend FROM region_demand ORDER BY region_id, demand_index DESC`);
  const maxEnt = Math.max(1, ...rows.map((r) => r.entrepreneurs));
  return rows.map((r) => {
    const supply = Math.round((r.entrepreneurs / maxEnt) * 100);
    const gap = (r.demand ?? 0) - supply;
    const level = (v: number) => (v >= 66 ? 'Yüksək' : v >= 40 ? 'Orta' : 'Aşağı');
    const rec = gap > 35 ? 'Yeni biznes imkanı' : gap > 15 ? 'İnkişaf potensialı' : gap < -25 ? 'Alternativ xidmət / ixtisaslaşma' : 'Balanslı bazar';
    const hidden = !opts.detailed && r.entrepreneurs > 0 && r.entrepreneurs < 5;
    return {
      ...r, entrepreneurs: hidden ? null : r.entrepreneurs, entrepreneurs_label: hidden ? '5-dən az' : String(r.entrepreneurs),
      self_employed: hidden ? null : r.self_employed, supply_index: supply, supply_level: level(supply), demand_level: level(r.demand ?? 0), gap, recommendation: rec,
      top_sectors: top.filter((t) => t.region_id === r.id).slice(0, 3).map((t) => ({ sector: sectorName(t.sector), n: hidden ? null : t.n })),
      top_demand: demandTop.filter((d) => d.region_id === r.id).slice(0, 3).map((d) => ({ sector: sectorName(d.sector), index: d.demand_index, trend: d.trend })),
      turnover: opts.detailed ? Number(r.turnover) : undefined,
    };
  });
}
