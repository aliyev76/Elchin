// Uçdan-uca API testi: işləyən serverə qarşı tam iş axınını yoxlayır.
// İstifadə: npm run test:e2e  (server http://localhost:3000 ünvanında işləməlidir)
const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
let passed = 0, failed = 0;
const ok = (cond: unknown, msg: string) => { if (cond) { passed++; console.log('  ✓', msg); } else { failed++; console.log('  ✗', msg); } };

function client() {
  let cookie = '';
  const call = async (path: string, opts: { method?: string; body?: unknown } = {}) => {
    const r = await fetch(BASE + '/api' + path, { method: opts.method ?? (opts.body !== undefined ? 'POST' : 'GET'), headers: { ...(opts.body !== undefined ? { 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}) }, body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined });
    const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
    const text = await r.text(); let json: any; try { json = JSON.parse(text); } catch { json = text; }
    return { status: r.status, data: json };
  };
  return { call, login: (email: string) => call('/auth/login', { body: { email, password: 'Demo123!' } }) };
}

(async () => {
  console.log('\n▶ Açıq endpointlər');
  const pub = client();
  ok((await pub.call('/meta')).data.regions.length >= 70, 'Rayonlar yüklənir (74)');
  ok((await pub.call('/products?category=sirniyyat')).data.items.length > 5, 'Market kataloqu filtr ilə işləyir');
  const map = (await pub.call('/map')).data.regions;
  ok(map.some((r: any) => r.entrepreneurs_label === '5-dən az'), 'Xəritədə kiçik saylar anonimləşdirilir');
  ok((await pub.call('/panel/admin/stats'.replace('/panel', ''))).status === 401, 'Admin statistikası girişsiz bağlıdır (401)');
  ok((await pub.call('/contact', { body: { name: 'Test İstifadəçi', contact: '+994501112233', kind: 'Sahibkaram', note: 'test' } })).status === 200, 'Əlaqə forması qəbul edilir');

  console.log('\n▶ Sifarişçi: 1000 dəstin AI ilə bölüşdürülməsi');
  const cu = client();
  ok((await cu.login('sifarisci@hashtag.az')).status === 200, 'Sifarişçi daxil oldu');
  ok((await cu.call('/admin/stats')).status === 403, 'Sifarişçi admin panelinə daxil ola bilmir (403)');
  const mine = (await cu.call('/orders?scope=mine')).data.items;
  const order = mine.find((o: any) => o.title.includes('1000 bayram'));
  ok(order && order.status === 'open', `Demo sifariş tapıldı (#${order?.id})`);
  const plan = (await cu.call(`/orders/${order.id}/plan`, { body: { max_executors: 5 } })).data;
  const rows = plan.items[0].rows;
  ok(rows.length === 5, `AI 5 icraçı seçdi: ${rows.map((r: any) => `${r.name.split(' ')[0]} ${r.qty}`).join(', ')}`);
  ok(rows.reduce((s: number, r: any) => s + r.qty, 0) === 1000, 'Payların cəmi düz 1000');
  ok(rows.every((r: any) => r.qty <= r.available && r.qty <= 400), 'Heç bir pay boş gücü və 40% limitini aşmır');
  ok(plan.items[0].rejected.some((r: any) => r.reason.includes('təsdiqlənməyib')), 'Təsdiqlənməmiş profil seçilmir');
  const alloc = (await cu.call(`/orders/${order.id}/allocate`, { body: { max_executors: 5 } })).data;
  ok(alloc.created === 5, 'Plan təsdiqləndi, 5 dəvət göndərildi');
  ok((await cu.call(`/orders/${order.id}/allocate`, { body: {} })).status === 400, 'Təkrar bölgü bloklanır');

  console.log('\n▶ Sahibkar (Aygün) öz dəvətini qəbul edir');
  const ay = client();
  await ay.login('sahibkar@hashtag.az');
  const ex = (await ay.call('/orders?scope=executing')).data.items;
  const myInv = ex.find((a: any) => a.order_id === order.id);
  if (myInv) {
    ok((await ay.call(`/allocations/${myInv.id}`, { body: { action: 'accept' } })).status === 200, `Aygün ${myInv.qty} dəstlik payı qəbul etdi`);
  } else console.log('  · Aygün bu planda yoxdur');
  const rest = await cu.call(`/orders/${order.id}/action`, { body: { action: 'simulate_accept' } });
  ok(rest.status === 200, 'Qalan icraçıların qəbulu simulyasiya olundu');
  let det = (await cu.call(`/orders/${order.id}`)).data;
  ok(det.order.status === 'contracting', 'Status: müqavilə imzalanır');
  ok(det.allocations.every((a: any) => a.contract_status === 'sent'), '5 müqavilə avtomatik yaradıldı');

  console.log('\n▶ Elektron imza (SMS kodu)');
  ok((await cu.call(`/orders/${order.id}/action`, { body: { action: 'sign_all', code: '000000' } })).status === 400, 'Səhv SMS kodu rədd edilir');
  const otp = (await cu.call(`/orders/${order.id}/action`, { body: { action: 'sign_all_otp' } })).data;
  ok(/^\d{6}$/.test(otp.demo_code), 'Demo SMS kodu alındı');
  ok((await cu.call(`/orders/${order.id}/action`, { body: { action: 'sign_all', code: otp.demo_code } })).data.signed === 5, 'Sifarişçi 5 müqaviləni imzaladı');
  if (myInv) {
    const c = det.allocations.find((a: any) => a.entrepreneur_id === myInv.entrepreneur_id);
    const o2 = (await ay.call(`/contracts/${c.contract_id}/otp`, { body: {} })).data;
    ok((await ay.call(`/contracts/${c.contract_id}/sign`, { body: { code: o2.demo_code } })).data.status === 'signed', 'Aygün öz müqaviləsini imzaladı');
  }
  await cu.call(`/orders/${order.id}/action`, { body: { action: 'simulate_sign' } });
  det = (await cu.call(`/orders/${order.id}`)).data;
  ok(det.order.status === 'awaiting_payment', 'Bütün müqavilələr imzalandı → ödəniş gözlənilir');

  console.log('\n▶ Təhlükəsiz ödəniş, icra və keyfiyyət yoxlaması');
  const pay = (await cu.call(`/orders/${order.id}/action`, { body: { action: 'pay' } })).data;
  ok(pay.total > 5000 && pay.ref.startsWith('DEMO-ESC'), `Təhlükəsiz hesaba ${pay.total} ₼ yatırıldı`);
  if (myInv) {
    ok((await ay.call(`/allocations/${myInv.id}`, { body: { action: 'progress', progress: 60 } })).data.progress === 60, 'Aygün irəliləyişi 60% qeyd etdi');
    ok((await ay.call(`/allocations/${myInv.id}`, { body: { action: 'deliver' } })).status === 200, 'Aygün təhvil verdi');
  }
  await cu.call(`/orders/${order.id}/action`, { body: { action: 'simulate_delivery' } });
  det = (await cu.call(`/orders/${order.id}`)).data;
  ok(det.order.status === 'delivered', 'Bütün paylar təhvil verildi');
  const allocs = det.allocations;
  const full = { miqdar: true, qablasdirma: true, keyfiyyet: true, etiket: true, vaxtinda: true };
  const failQc = (await cu.call(`/allocations/${allocs[0].id}`, { body: { action: 'qc', checklist: full, sample_size: 20, defects: 3 } })).data;
  ok(failQc.result === 'fail', 'Qüsur 15% → yoxlamadan keçmədi, düzəliş tələb olundu');
  await cu.call(`/orders/${order.id}/action`, { body: { action: 'simulate_delivery' } });
  for (const a of allocs) {
    const r = (await cu.call(`/allocations/${a.id}`, { body: { action: 'qc', checklist: full, sample_size: 20, defects: 0 } })).data;
    if (r.result !== 'pass') ok(false, `QC uğursuz: ${a.full_name}`);
  }
  det = (await cu.call(`/orders/${order.id}`)).data;
  ok(det.order.status === 'completed', 'Bütün yoxlamalar uğurlu → sifariş tamamlandı');
  ok(det.payments.every((p: any) => p.status === 'released'), 'Ödənişlər icraçılara köçürüldü (3% komissiya ilə)');

  console.log('\n▶ Qarşılıqlı rəylər (kor rəy prinsipi)');
  const target = myInv ? myInv.entrepreneur_id : allocs[0].entrepreneur_id;
  const r1 = (await cu.call('/reviews', { body: { order_id: order.id, to_user: target, scores: { keyfiyyet: 5, vaxt: 5, unsiyyet: 4, deyer: 5 }, comment: 'Əla iş' } })).data;
  ok(r1.published === false, 'Sifarişçinin rəyi qarşı tərəf yazana qədər gizlidir');
  if (myInv) {
    const recv = (await ay.call('/reviews')).data.received.find((r: any) => r.order_id === order.id);
    ok(recv && recv.comment === null, 'Dərc olunmamış rəyin məzmunu API-də gizlədilir');
    const r2res = await ay.call('/reviews', { body: { order_id: order.id, to_user: det.order.customer_id, scores: { odenis: 5, aydinliq: 5, unsiyyet: 5 }, comment: 'Etibarlı sifarişçi' } });
    const r2 = r2res.data;
    if (!r2.published) console.log('   ', r2res.status, JSON.stringify(r2));
    ok(r2.published === true, 'Hər iki tərəf yazdı → rəylər eyni anda dərc olundu');
    const fin = (await ay.call('/finance/transactions?q=Sifariş')).data.items;
    ok(fin.some((t: any) => t.source === 'payment'), 'Ödəniş Aygünün maliyyə uçotuna avtomatik gəlir kimi yazıldı');
  }

  console.log('\n▶ AI köməkçi və analitika (sahibkar)');
  const ai = (await ay.call('/ai/chat', { body: { message: 'Bu gün 4 kq paxlava satdım, kilosu 18 manatdan' } })).data;
  ok(ai.action?.type === 'record_transaction' && ai.action.data.amount === 72, 'AI cümlədən 72 ₼ satışı çıxardı');
  ok((await ay.call('/finance/transactions', { body: { ...ai.action.data, source: 'ai' } })).status === 200, 'Təsdiqlənmiş qeyd uçota yazıldı');
  ok(((await ay.call('/ai/chat', { body: { message: 'Bu ay qazancım nə qədərdir?' } })).data.reply as string).includes('xalis qazanc'), 'AI aylıq qazancı hesabladı');
  const b2b = (await ay.call('/b2b')).data;
  const honey = b2b.suppliers.find((s: any) => s.item_key === 'bal');
  ok(honey && honey.full_name.startsWith('Elvin') && honey.saving === 120, `B2B: Elvin balı 19 ₼-a, aylıq qənaət ${honey?.saving} ₼, məsafə ${honey?.dist} km`);
  const pr = (await ay.call('/pricing', { body: { item_key: 'paxlava', unit: 'kq', batch_qty: 10, materials: 95, packaging: 12, labor_hours: 6, hourly_rate: 5, energy: 8, transport: 5, overhead: 6, margin_pct: 30 } })).data;
  ok(pr.unit_cost === 15.6 && pr.market && pr.recommended > pr.unit_cost, `Qiymət: maya ${pr.unit_cost} ₼, tövsiyə ${pr.recommended} ₼, etibarlılıq ${pr.confidence}`);
  const tw = (await ay.call('/twin', { body: { investment: 1500, capacity_increase_pct: 50, demand_capture_pct: 70, extra_monthly_cost: 40, price_change_pct: 0 } })).data;
  ok(tw.scenarios.length === 3, `Biznes əkizi: real ssenaridə özünüödəmə ${tw.scenarios[1].payback_months} ay`);
  ok((await ay.call('/radar')).data.items.length > 3, 'Fürsət radarı uyğun fürsətlər tapdı');
  ok((await ay.call('/resources')).data.capacity.daily === 25, 'Resurs paylaşımı: güc hesablanır');
  ok((await ay.call('/forecast')).data.months.length === 3, 'Satış proqnozu 3 ay üçün hazırlandı');

  console.log('\n▶ Qeydiyyat və VÖEN yoxlaması');
  const nu = client();
  ok((await nu.call('/voen/check', { body: { voen: '123' } })).data.valid === false, 'Yanlış formatlı VÖEN rədd edilir');
  ok((await nu.call('/voen/check', { body: { voen: '1700555552' } })).data.valid === false, 'Ləğv edilmiş VÖEN rədd edilir');
  ok((await nu.call('/voen/check', { body: { voen: '1700123452' } })).data.found === true, 'Aktiv VÖEN demo reyestrdə tapıldı');
  const phone = '+99455' + String(Math.floor(1000000 + Math.random() * 8999999));
  const code = (await nu.call('/auth/otp', { body: { phone } })).data.demo_code;
  const reg = await nu.call('/auth/register', { body: { email: `test${Date.now()}@demo.az`, password: 'Test12345', phone, otp: code, account_type: 'individual', full_name: 'Test Sahibkar', voen: '1700123452', region_id: map[0].id, sector: 'derzilik', capacity_daily: 10, products: [{ name: 'Şalvar tikişi', unit: 'ədəd', price: 20 }] } });
  ok(reg.status === 200, 'Yeni sahibkar qeydiyyatdan keçdi');
  ok((await nu.call('/profile')).data.profile.verification_status === 'pending', 'Profil yoxlama növbəsinə düşdü');

  console.log('\n▶ Administrator');
  const ad = client();
  await ad.login('admin@hashtag.az');
  const q = (await ad.call('/admin/verification')).data.items;
  const newU = q.find((u: any) => u.full_name === 'Test Sahibkar');
  ok(!!newU, 'Yeni profil verifikasiya növbəsində görünür');
  ok((await ad.call(`/admin/verification/${newU.id}`, { body: { decision: 'approve' } })).status === 200, 'Admin profili təsdiqlədi');
  const st = (await ad.call('/admin/stats')).data.stats;
  ok(st.commission > 0 && st.gmv > 0, `Admin statistikası: GMV ${st.gmv} ₼, komissiya ${st.commission} ₼`);
  ok(String((await ad.call('/admin/export?type=users')).data).includes('id;ad;email'), 'CSV ixracı işləyir');

  console.log(`\nNəticə: ${passed} uğurlu, ${failed} uğursuz\n`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
