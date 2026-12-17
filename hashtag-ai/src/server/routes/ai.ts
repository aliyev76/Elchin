import { register } from '../router';
import { q, one } from '@/lib/db';
import { body, str, num, ApiError, need } from '@/lib/http';
import { requireUser } from '@/lib/auth';
import { assistantReply, aiMode, generateMarketing, generateOffer } from '@/lib/ai/assistant';
import { pricing, twinBaseline, simulateTwin, b2bMatches, resourceBoard, radar } from '@/lib/engine/analytics';
import { notify } from '@/lib/notify';

register([
  // ---------------------------------------------------------------- AI köməkçi
  ['GET', '/ai/chat', async () => {
    const u = await requireUser();
    const items = await q('SELECT * FROM ai_messages WHERE user_id=$1 ORDER BY id DESC LIMIT 40', [u.id]);
    return { items: items.reverse(), mode: aiMode() };
  }],
  ['POST', '/ai/chat', async ({ req }) => {
    const u = await requireUser();
    const b = await body(req);
    const message = str(b.message, 'Mesaj', { max: 1000 });
    const hist = await q<any>('SELECT role, content FROM ai_messages WHERE user_id=$1 ORDER BY id DESC LIMIT 6', [u.id]);
    await q('INSERT INTO ai_messages(user_id,role,content,meta) VALUES ($1,$2,$3,$4)', [u.id, 'user', message, JSON.stringify({ voice: !!b.voice })]);
    const r = await assistantReply(u.id, message, hist.reverse());
    const [row] = await q<any>('INSERT INTO ai_messages(user_id,role,content,meta) VALUES ($1,$2,$3,$4) RETURNING id', [u.id, 'assistant', r.reply, JSON.stringify({ action: r.action ?? null, suggestions: r.suggestions ?? null, mode: r.mode })]);
    return { ...r, id: row.id };
  }],
  ['DELETE', '/ai/chat', async () => {
    const u = await requireUser();
    await q('DELETE FROM ai_messages WHERE user_id=$1', [u.id]);
    return { ok: true };
  }],
  ['POST', '/ai/feedback', async ({ req }) => {
    const u = await requireUser();
    const b = await body(req);
    await q('UPDATE ai_messages SET feedback=$3 WHERE id=$1 AND user_id=$2', [Number(b.id), u.id, b.useful ? 'useful' : 'not_useful']);
    return { ok: true };
  }],
  ['POST', '/ai/marketing', async ({ req }) => {
    const u = await requireUser('entrepreneur');
    const b = await body(req);
    const r = await generateMarketing(u.id, Number(b.product_id), String(b.channel ?? 'instagram'), String(b.tone ?? 'isti'));
    return need(r, 'Məhsul tapılmadı');
  }],

  // ---------------------------------------------------------------- Qiymət, proqnoz, əkiz
  ['POST', '/pricing', async ({ req }) => {
    const u = await requireUser('entrepreneur');
    const b = await body(req);
    const n = (k: string, label: string) => num(b[k] ?? 0, label, { min: 0 });
    return pricing(u.id, {
      item_key: b.item_key || undefined, unit: b.unit || undefined, batch_qty: num(b.batch_qty, 'Partiya həcmi', { min: 1 }),
      materials: n('materials', 'Xammal'), packaging: n('packaging', 'Qablaşdırma'), labor_hours: n('labor_hours', 'İş saatı'), hourly_rate: n('hourly_rate', 'Saatlıq əmək dəyəri'),
      energy: n('energy', 'Enerji'), transport: n('transport', 'Nəqliyyat'), overhead: n('overhead', 'Digər xərclər'), margin_pct: num(b.margin_pct ?? 25, 'Marja', { min: 0, max: 300 }),
    });
  }],
  ['GET', '/twin', async () => {
    const u = await requireUser('entrepreneur');
    return { baseline: await twinBaseline(u.id), saved: await q('SELECT * FROM twin_scenarios WHERE user_id=$1 ORDER BY id DESC LIMIT 10', [u.id]) };
  }],
  ['POST', '/twin', async ({ req }) => {
    const u = await requireUser('entrepreneur');
    const b = await body(req);
    const input = {
      investment: num(b.investment, 'İnvestisiya', { min: 0 }), capacity_increase_pct: num(b.capacity_increase_pct, 'Güc artımı', { min: 0, max: 500 }),
      demand_capture_pct: num(b.demand_capture_pct, 'Satıla bilən pay', { min: 0, max: 100 }), extra_monthly_cost: num(b.extra_monthly_cost ?? 0, 'Əlavə aylıq xərc', { min: 0 }),
      price_change_pct: num(b.price_change_pct ?? 0, 'Qiymət dəyişikliyi', { min: -50, max: 100 }),
    };
    const baseline = b.baseline_revenue ? { revenue: Number(b.baseline_revenue), cost: Number(b.baseline_cost), variable_ratio: Math.min(0.85, Number(b.baseline_cost) / Math.max(1, Number(b.baseline_revenue))) } : await twinBaseline(u.id);
    const result = simulateTwin(baseline, input);
    if (b.save) await q('INSERT INTO twin_scenarios(user_id,name,inputs,result) VALUES ($1,$2,$3,$4)', [u.id, str(b.name, 'Ssenari adı', { max: 120 }), JSON.stringify(input), JSON.stringify(result)]);
    return { baseline, ...result };
  }],
  ['DELETE', '/twin/:id', async ({ params }) => {
    const u = await requireUser('entrepreneur');
    await q('DELETE FROM twin_scenarios WHERE id=$1 AND user_id=$2', [Number(params.id), u.id]);
    return { ok: true };
  }],

  // ---------------------------------------------------------------- B2B uyğunlaşdırma
  ['GET', '/b2b', async () => {
    const u = await requireUser('entrepreneur');
    return b2bMatches(u.id);
  }],
  ['POST', '/b2b', async ({ req }) => {
    const u = await requireUser('entrepreneur');
    const b = await body(req);
    const to = num(b.to_user, 'Tərəfdaş', { int: true });
    if (to === u.id) throw new ApiError(400, 'Özünüzlə əlaqə yarada bilməzsiniz');
    await q(`INSERT INTO b2b_connections(from_user,to_user,item_key,kind,saving_estimate) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (from_user,to_user,item_key) DO NOTHING`,
      [u.id, to, b.item_key ?? null, b.kind === 'buyer' ? 'buyer' : 'supplier', Number(b.saving) || null]);
    await notify(to, {
      title: b.kind === 'buyer' ? 'Yeni təchizatçı təklifi' : 'Yeni alıcı sorğusu',
      body: b.kind === 'buyer' ? `${u.full_name} sizə ${b.item_key ?? 'məhsul'} təklif etmək istəyir.` : `${u.full_name} sizdən ${b.item_key ?? 'məhsul'} almaq istəyir.`,
      link: '/panel/terefdasliq', kind: 'ai', channels: ['whatsapp'],
    });
    return { ok: true };
  }],
  ['PATCH', '/b2b/:id', async ({ req, params }) => {
    const u = await requireUser('entrepreneur');
    const b = await body(req);
    const c = need(await one<any>('SELECT * FROM b2b_connections WHERE id=$1 AND to_user=$2', [Number(params.id), u.id]));
    const status = b.accept ? 'accepted' : 'declined';
    await q('UPDATE b2b_connections SET status=$2 WHERE id=$1', [c.id, status]);
    await notify(c.from_user, { title: b.accept ? 'Tərəfdaşlıq qəbul edildi' : 'Tərəfdaşlıq rədd edildi', body: b.accept ? `${u.full_name} ilə əlaqə məlumatları açıldı.` : u.full_name, link: '/panel/terefdasliq', kind: b.accept ? 'success' : 'info' });
    return { ok: true };
  }],

  // ---------------------------------------------------------------- Resurs paylaşımı
  ['GET', '/resources', async () => {
    const u = await requireUser('entrepreneur');
    return resourceBoard(u.id);
  }],
  ['POST', '/resources', async ({ req }) => {
    const u = await requireUser('entrepreneur');
    const b = await body(req);
    const kind = b.kind === 'offer' ? 'offer' : 'request';
    const r = await q<any>(`INSERT INTO resource_posts(user_id,kind,sector,title,qty,unit,price,until_date) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [u.id, kind, b.sector || u.sector, str(b.title, 'Başlıq', { min: 5, max: 160 }), num(b.qty, 'Miqdar', { min: 1, int: true }), str(b.unit, 'Vahid'), num(b.price, 'Qiymət', { optional: true, min: 0 }), b.until_date || null]);
    return { post: r[0] };
  }],
  ['PATCH', '/resources/:id', async ({ params }) => {
    const u = await requireUser('entrepreneur');
    await q(`UPDATE resource_posts SET status='closed' WHERE id=$1 AND user_id=$2`, [Number(params.id), u.id]);
    return { ok: true };
  }],
  ['POST', '/resources/:id/deal', async ({ req, params }) => {
    const u = await requireUser('entrepreneur');
    const b = await body(req);
    const p = need(await one<any>('SELECT * FROM resource_posts WHERE id=$1 AND status=$2', [Number(params.id), 'open']), 'Elan tapılmadı');
    if (p.user_id === u.id) throw new ApiError(400, 'Öz elanınıza cavab verə bilməzsiniz');
    const provider = p.kind === 'request' ? u.id : p.user_id;
    const requester = p.kind === 'request' ? p.user_id : u.id;
    await q('INSERT INTO resource_deals(post_id,provider_id,requester_id,qty,price) VALUES ($1,$2,$3,$4,$5)', [p.id, provider, requester, num(b.qty ?? p.qty, 'Miqdar', { min: 1, int: true }), b.price ?? p.price]);
    await notify(p.user_id, { title: p.kind === 'request' ? 'Sorğunuza təklif gəldi' : 'Boş gücünüzə maraq var', body: `${u.full_name}: “${p.title}”`, link: '/panel/resurslar', kind: 'ai', channels: ['whatsapp'] });
    return { ok: true };
  }],
  ['PATCH', '/resource-deals/:id', async ({ req, params }) => {
    const u = await requireUser('entrepreneur');
    const b = await body(req);
    const d = need(await one<any>('SELECT d.*, p.user_id AS owner, p.title FROM resource_deals d JOIN resource_posts p ON p.id=d.post_id WHERE d.id=$1', [Number(params.id)]));
    if (d.owner !== u.id && !(b.status === 'completed' && [d.provider_id, d.requester_id].includes(u.id))) throw new ApiError(403, 'İcazə yoxdur');
    const status = ['accepted', 'declined', 'completed'].includes(b.status) ? b.status : 'declined';
    await q('UPDATE resource_deals SET status=$2 WHERE id=$1', [d.id, status]);
    if (status === 'accepted') await q(`UPDATE resource_posts SET status='matched' WHERE id=$1`, [d.post_id]);
    if (status === 'completed' && d.price) {
      await q(`INSERT INTO transactions(user_id,type,category,amount,description,source) VALUES ($1,'income','Xidmət',$2,$3,'manual')`, [d.provider_id, d.price, `Resurs paylaşımı: ${d.title}`]);
      await q(`INSERT INTO transactions(user_id,type,category,amount,description,source) VALUES ($1,'expense','Digər',$2,$3,'manual')`, [d.requester_id, d.price, `Resurs paylaşımı: ${d.title}`]);
    }
    const other = d.provider_id === u.id ? d.requester_id : d.provider_id;
    await notify(other, { title: status === 'accepted' ? 'Resurs razılaşması qəbul edildi' : status === 'completed' ? 'Resurs razılaşması tamamlandı' : 'Resurs təklifi rədd edildi', body: d.title, link: '/panel/resurslar', kind: 'info' });
    return { ok: true };
  }],

  // ---------------------------------------------------------------- Fürsət radarı
  ['GET', '/radar', async () => {
    const u = await requireUser('entrepreneur');
    return radar(u.id);
  }],
  ['POST', '/radar/:id', async ({ req, params }) => {
    const u = await requireUser('entrepreneur');
    const b = await body(req);
    const o = need(await one<any>('SELECT o.*, r.name AS region FROM opportunities o LEFT JOIN regions r ON r.id=o.region_id WHERE o.id=$1', [Number(params.id)]));
    if (b.action === 'offer') {
      const offer = await generateOffer(u.id, { title: o.title, description: o.description, region: o.region, value: o.value_estimate });
      await q(`INSERT INTO opportunity_actions(user_id,opportunity_id,status,offer_text) VALUES ($1,$2,'offer',$3) ON CONFLICT (user_id,opportunity_id) DO UPDATE SET status='offer', offer_text=EXCLUDED.offer_text`, [u.id, o.id, offer.text]);
      return offer;
    }
    const status = b.action === 'dismiss' ? 'dismissed' : 'interested';
    await q(`INSERT INTO opportunity_actions(user_id,opportunity_id,status) VALUES ($1,$2,$3) ON CONFLICT (user_id,opportunity_id) DO UPDATE SET status=EXCLUDED.status`, [u.id, o.id, status]);
    return { ok: true };
  }],
]);
