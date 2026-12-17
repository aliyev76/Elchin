import fs from 'fs';
import path from 'path';
import { geoArea, geoCentroid } from 'd3-geo';
import type { Db } from './db';
import { SECTORS } from './constants';
import { hashPassword } from './crypto';

// Sintetik demo məlumatları. Bütün şəxslər, şirkətlər və VÖEN-lər uydurmadır.

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const R = rng(20261217);
const rint = (a: number, b: number) => Math.floor(a + R() * (b - a + 1));
const pick = <T,>(arr: readonly T[]) => arr[Math.floor(R() * arr.length)];
const iso = (d: Date) => d.toISOString().slice(0, 10);
const daysFrom = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return iso(d);
};

export const DEMO_PASSWORD = 'Demo123!';

export async function seed(db: Db) {
  const Q = db.query;
  const existing = await Q<{ c: number }>('SELECT count(*)::int AS c FROM users');
  if (existing[0].c > 0) return;

  // ---------- Rayonlar ----------
  const gj = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'public', 'geo', 'az.geojson'), 'utf8'));
  const byCode = new Map<string, { name: string; econ: string; area: number; c: [number, number] }>();
  for (const f of gj.features) {
    const area = geoArea(f);
    const cur = byCode.get(f.properties.code);
    if (!cur || area > cur.area) byCode.set(f.properties.code, { name: f.properties.name, econ: f.properties.econ, area, c: geoCentroid(f) as [number, number] });
  }
  const regionId: Record<string, number> = {};
  const regionLL: Record<number, [number, number]> = {};
  for (const [code, r] of byCode) {
    const row = await Q<{ id: number }>('INSERT INTO regions(code,name,econ_region,lat,lng) VALUES ($1,$2,$3,$4,$5) RETURNING id', [code, r.name, r.econ, r.c[1], r.c[0]]);
    regionId[code] = row[0].id;
    regionLL[row[0].id] = [r.c[1], r.c[0]];
  }
  for (const s of SECTORS) await Q('INSERT INTO sectors(key,name,icon) VALUES ($1,$2,$3)', [s.key, s.name, s.icon]);

  const pw = hashPassword(DEMO_PASSWORD);
  let voenSeq = 150000000;
  const nextVoen = (legal: boolean) => String(++voenSeq) + (legal ? '1' : '2');

  type U = {
    email: string; name: string; role: 'entrepreneur' | 'customer' | 'admin'; account?: string; company?: string; region: string; sector?: string;
    cap?: number; rating?: number; rc?: number; ontime?: number; status?: string; dlat?: number; dlng?: number; phone?: string; self?: boolean; target?: number; sales?: number; equipment?: string; legalForm?: string; vat?: boolean;
  };
  const ids: Record<string, number> = {};
  async function addUser(u: U) {
    const rid = regionId[u.region];
    const [la, ln] = regionLL[rid];
    const lat = la + (u.dlat ?? (R() - 0.5) * 0.08);
    const lng = ln + (u.dlng ?? (R() - 0.5) * 0.08);
    const legal = u.account === 'legal' || u.role === 'customer';
    const voen = u.role === 'admin' ? null : nextVoen(legal);
    const row = await Q<{ id: number }>(
      `INSERT INTO users(email,phone,password_hash,role,account_type,full_name,company_name,voen,legal_form,vat_payer,legal_address,address,region_id,lat,lng,sector,signatory,iban,whatsapp,equipment,capacity_daily,monthly_sales,monthly_target,is_self_employed,beneficiary_no,verification_status,rating_avg,rating_count,on_time_rate,created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29, now() - ($30 || ' days')::interval) RETURNING id`,
      [
        u.email, u.phone ?? `+99450${rint(1000000, 9999999)}`, pw, u.role, u.account ?? (u.role === 'customer' ? 'customer' : u.role === 'admin' ? 'admin' : 'individual'),
        u.name, u.company ?? null, voen, u.legalForm ?? (legal ? 'MMC' : 'Fərdi sahibkar'), u.vat ?? legal,
        `${byCode.get(u.region)!.name}, demo ünvan ${rint(1, 120)}`, `${byCode.get(u.region)!.name} ş., ${pick(['Nizami', 'Füzuli', 'Azadlıq', 'Heydər Əliyev', 'M.Ə.Rəsulzadə', 'Xətai'])} küç. ${rint(1, 90)}`,
        rid, lat, lng, u.sector ?? null, u.role === 'customer' ? u.name : null,
        u.role === 'admin' ? null : `AZ${rint(10, 99)}DEMO${String(rint(1e9, 9e9))}${rint(1000, 9999)}`, u.phone ?? null, u.equipment ?? null,
        u.cap ?? 0, u.sales ?? 0, u.target ?? 0, u.self ?? false, u.self ? `ÖM-2025-${rint(10000, 99999)}` : null,
        u.status ?? 'verified', u.rating ?? 0, u.rc ?? 0, u.ontime ?? 0.9, rint(30, 400),
      ],
    );
    ids[u.email] = row[0].id;
    if (voen) await Q('INSERT INTO voen_registry(voen,name,taxpayer_type,registered_at) VALUES ($1,$2,$3,$4)', [voen, u.company ?? u.name, legal ? 'Hüquqi şəxs' : 'Fiziki şəxs', daysFrom(-rint(200, 2000))]);
    return row[0].id;
  }

  // ---------- Demo hesablar ----------
  const admin = await addUser({ email: 'admin@hashtag.az', name: 'Platforma Administratoru', role: 'admin', region: 'BA', phone: '+994501110000' });
  const aygun = await addUser({ email: 'sahibkar@hashtag.az', name: 'Aygün Məmmədova', role: 'entrepreneur', region: 'SA', sector: 'sirniyyat', cap: 25, rating: 4.8, rc: 31, ontime: 0.96, dlat: 0, dlng: 0, phone: '+994502223344', self: true, target: 1500, sales: 1350, equipment: 'Sənaye sobası, xəmir yoğuran maşın, soyuducu vitrin' });
  const ulduz = await addUser({ email: 'sifarisci@hashtag.az', name: 'Ulduz Korporativ Həllər MMC', company: 'Ulduz Korporativ Həllər MMC', role: 'customer', account: 'customer', region: 'BA', rating: 4.7, rc: 18, phone: '+994503334455' });

  // Şirniyyatçılar (1000 dəst ssenarisi)
  const conf = [
    { email: 'sebine@demo.az', name: 'Səbinə Qasımova', region: 'SA', cap: 20, rating: 4.6, rc: 22, ontime: 0.92, price: 5.0 },
    { email: 'gulnar@demo.az', name: 'Gülnar Əliyeva', region: 'QAB', cap: 30, rating: 4.9, rc: 40, ontime: 0.97, price: 5.4 },
    { email: 'lale@demo.az', name: 'Lalə Hüseynova', region: 'OGU', cap: 15, rating: 4.4, rc: 12, ontime: 0.88, price: 4.9 },
    { email: 'nermin@demo.az', name: 'Nərmin Kərimova', region: 'ISM', cap: 20, rating: 4.7, rc: 19, ontime: 0.94, price: 5.1 },
    { email: 'zehra@demo.az', name: 'Zəhra Babayeva', region: 'GA', cap: 35, rating: 4.5, rc: 27, ontime: 0.9, price: 5.3 },
    { email: 'ulviyye@demo.az', name: 'Ülviyyə Rzayeva', region: 'BA', cap: 40, rating: 4.7, rc: 35, ontime: 0.95, price: 6.2 },
    { email: 'sevinc@demo.az', name: 'Sevinc Orucova', region: 'QBA', cap: 18, rating: 3.9, rc: 9, ontime: 0.8, price: 5.0 },
    { email: 'konul@demo.az', name: 'Könül Nəsirova', region: 'SMI', cap: 12, rating: 0, rc: 0, ontime: 0.9, price: 5.6, status: 'pending' },
  ];
  const confIds: number[] = [];
  for (const c of conf) confIds.push(await addUser({ ...c, role: 'entrepreneur', sector: 'sirniyyat', self: true, target: 1200, sales: rint(700, 1600), equipment: 'Soba, xəmir maşını' }));

  // Arıçılar
  const elvin = await addUser({ email: 'elvin@demo.az', name: 'Elvin Həsənov', role: 'entrepreneur', region: 'SA', sector: 'aricilik', cap: 8, rating: 4.8, rc: 25, ontime: 0.95, dlat: 0.03, dlng: 0.02, self: true, equipment: '60 arı pətəyi, bal süzgəci' });
  const bees = [elvin];
  for (const [email, name, reg] of [['kamran@demo.az', 'Kamran Mirzəyev', 'QAB'], ['tural@demo.az', 'Tural Cəfərov', 'ZAQ'], ['ferid@demo.az', 'Fərid Abbasov', 'LER'], ['vusal@demo.az', 'Vüsal Məmmədli', 'QBA'], ['samir@demo.az', 'Samir Hacıyev', 'SMI']] as const)
    bees.push(await addUser({ email, name, role: 'entrepreneur', region: reg, sector: 'aricilik', cap: rint(5, 12), rating: 4 + R(), rc: rint(5, 30), ontime: 0.85 + R() * 0.12, self: true }));
  const nigar = await addUser({ email: 'nigar@demo.az', name: 'Nigar Səfərova', role: 'entrepreneur', region: 'SA', sector: 'qablasdirma', cap: 300, rating: 4.7, rc: 16, ontime: 0.94, self: true });
  const murad = await addUser({ email: 'murad@demo.az', name: 'Murad Əhmədov', role: 'entrepreneur', region: 'BA', sector: 'fotoqrafiya', cap: 2, rating: 4.9, rc: 41 });
  const rauf = await addUser({ email: 'rauf@demo.az', name: 'Rauf Quliyev', role: 'entrepreneur', region: 'SA', sector: 'catdirilma', cap: 150, rating: 4.6, rc: 33 });
  const leyla = await addUser({ email: 'leyla@demo.az', name: 'Leyla Novruzova', role: 'entrepreneur', region: 'BA', sector: 'dekorasiya', cap: 3, rating: 4.8, rc: 20 });
  const rena = await addUser({ email: 'rena@demo.az', name: 'Rəna Quliyeva', role: 'entrepreneur', region: 'SA', sector: 'derzilik', cap: 30, rating: 4.7, rc: 18, self: true, equipment: '2 tikiş maşını, overlok' });
  const resad = await addUser({ email: 'resad@demo.az', name: 'Rəşad Abbasov', role: 'entrepreneur', region: 'SA', sector: 'derzilik', cap: 30, rating: 4.5, rc: 14, self: true });

  // Digər sahibkarlar — xəritə və bazar sıxlığı üçün
  const first = ['Aysel', 'Günay', 'Fidan', 'Səadət', 'Xəyalə', 'Nurlan', 'Orxan', 'Elnur', 'Ramil', 'Zaur', 'Mehriban', 'Təranə', 'İlkin', 'Cavid', 'Pərvin', 'Röya', 'Anar', 'Emin', 'Şəbnəm', 'Kənan'];
  const last = ['Məmmədov', 'Əliyev', 'Hüseynov', 'Həsənov', 'Quliyev', 'İsmayılov', 'Kərimov', 'Rəhimov', 'Abdullayev', 'Süleymanov', 'Mustafayev', 'Bayramov'];
  const female = new Set(['Aysel', 'Günay', 'Fidan', 'Səadət', 'Xəyalə', 'Mehriban', 'Təranə', 'Pərvin', 'Röya', 'Şəbnəm']);
  const regionPool = ['BA', 'SM', 'GA', 'SA', 'QBA', 'QUS', 'XAC', 'LA', 'MAS', 'AST', 'LER', 'SMI', 'ISM', 'QAB', 'OGU', 'ZAQ', 'QAX', 'BAL', 'SKR', 'TOV', 'QAZ', 'GYG', 'BAR', 'AGC', 'MI', 'YEV', 'SR', 'SAB', 'SAL', 'NX', 'CAL', 'GOY', 'KUR', 'ABS', 'AGS'];
  const bias: Record<string, string[]> = { QBA: ['meyve-qurutma', 'istixana'], QUS: ['meyve-qurutma', 'xalcaciliq'], LA: ['istixana', 'sud-mehsullari'], MAS: ['istixana'], SMI: ['aricilik', 'xalcaciliq'], SA: ['derzilik', 'senetkarliq', 'sirniyyat'], GA: ['fotoqrafiya', 'derzilik'], BA: ['fotoqrafiya', 'dekorasiya', 'catdirilma', 'usta'] };
  const others: number[] = [];
  for (let i = 0; i < 70; i++) {
    const reg = pick(regionPool);
    const sector = R() < 0.55 && bias[reg] ? pick(bias[reg]) : pick(SECTORS).key;
    const f = pick(first);
    let l = pick(last);
    if (female.has(f)) l = l + 'a';
    others.push(await addUser({ email: `sahibkar${i + 1}@demo.az`, name: `${f} ${l}`, role: 'entrepreneur', region: reg, sector, cap: rint(5, 40), rating: 3.8 + R() * 1.2, rc: rint(0, 30), ontime: 0.8 + R() * 0.18, self: R() < 0.7, status: R() < 0.1 ? 'pending' : 'verified' }));
  }

  // Sifarişçilər
  const otel = await addUser({ email: 'otel@demo.az', name: 'Dağ Yamacı Otel MMC', company: 'Dağ Yamacı Otel MMC', role: 'customer', account: 'customer', region: 'SA', rating: 4.6, rc: 9 });
  const restoran = await addUser({ email: 'restoran@demo.az', name: 'Ləzzət Restoran Şəbəkəsi MMC', company: 'Ləzzət Restoran Şəbəkəsi MMC', role: 'customer', account: 'customer', region: 'BA', rating: 4.4, rc: 14 });
  const tedbir = await addUser({ email: 'tedbir@demo.az', name: 'Novator Tədbirlər MMC', company: 'Novator Tədbirlər MMC', role: 'customer', account: 'customer', region: 'BA', rating: 4.8, rc: 6 });

  // Qeydiyyat testi üçün reyestrdə olan, lakin hələ platformada olmayan VÖEN-lər
  await Q(`INSERT INTO voen_registry(voen,name,taxpayer_type,registered_at) VALUES
    ('1700123452','Demo Fərdi Sahibkar','Fiziki şəxs','2024-05-14'),
    ('1700987651','Demo Kooperativ MMC','Hüquqi şəxs','2023-02-01'),
    ('1700555552','Ləğv edilmiş Demo FŞ','Fiziki şəxs','2019-01-01')`);
  await Q(`UPDATE voen_registry SET status='inactive' WHERE voen='1700555552'`);

  // ---------- Məhsullar ----------
  async function addProduct(owner: number, p: { name: string; key: string; cat: string; unit: string; price: number; cap: number; desc: string; lead?: number; min?: number; wholesale?: number; img?: string }) {
    await Q(`INSERT INTO products(owner_id,name,item_key,category,description,unit,price,wholesale_price,min_order,lead_days,monthly_capacity,image)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`, [owner, p.name, p.key, p.cat, p.desc, p.unit, p.price, p.wholesale ?? null, p.min ?? 1, p.lead ?? 3, p.cap, p.img ?? p.cat]);
  }
  await addProduct(aygun, { name: 'Şəki paxlavası', key: 'paxlava', cat: 'sirniyyat', unit: 'kq', price: 18, wholesale: 16, cap: 250, desc: 'Ənənəvi resept, düyü unu və təbii bal ilə. 1 kq qutuda.' });
  await addProduct(aygun, { name: 'Şəkərbura (ev üsulu)', key: 'paxlava', cat: 'sirniyyat', unit: 'kq', price: 16, cap: 200, desc: 'Qoz içlikli, əl ilə naxışlanmış.' });
  await addProduct(aygun, { name: 'Bayram şirniyyat dəsti', key: 'paxlava', cat: 'sirniyyat', unit: 'dəst', price: 5.2, wholesale: 4.9, min: 20, cap: 550, desc: 'Paxlava, şəkərbura və qoğaldan ibarət hədiyyəlik dəst (0,5 kq).' });
  for (let i = 0; i < conf.length; i++) {
    await addProduct(confIds[i], { name: 'Bayram şirniyyat dəsti', key: 'paxlava', cat: 'sirniyyat', unit: 'dəst', price: conf[i].price, min: 20, cap: conf[i].cap * 22, desc: 'Hədiyyəlik şirniyyat dəsti, 0,5 kq.' });
    await addProduct(confIds[i], { name: pick(['Paxlava', 'Şəkərbura', 'Qarabağ kətəsi', 'Mütəkkə']), key: 'paxlava', cat: 'sirniyyat', unit: 'kq', price: 15 + rint(0, 5), cap: 150, desc: 'Ev üsulu ilə hazırlanır.' });
  }
  const beePrices = [19, 22, 21, 20, 23, 24];
  for (let i = 0; i < bees.length; i++) {
    await addProduct(bees[i], { name: 'Dağ çiçəyi balı', key: 'bal', cat: 'aricilik', unit: 'kq', price: beePrices[i], wholesale: beePrices[i] - 1, min: 1, cap: 120, desc: 'Təbii, laboratoriya analizi olunmuş bal.' });
    await addProduct(bees[i], { name: 'Kiçik bal qabı (50 q)', key: 'bal', cat: 'aricilik', unit: 'ədəd', price: 3.5 + i * 0.2, min: 50, cap: 1500, desc: 'Hədiyyə qutuları üçün porsiya balı.' });
  }
  await addProduct(nigar, { name: 'Karton hədiyyə qutusu', key: 'qutu', cat: 'qablasdirma', unit: 'ədəd', price: 0.85, min: 100, cap: 6000, desc: 'Loqo çapı ilə, 3 ölçüdə.' });
  await addProduct(murad, { name: 'Korporativ tədbir fotoçəkilişi', key: 'foto xidməti', cat: 'fotoqrafiya', unit: 'saat', price: 60, cap: 40, desc: 'Peşəkar avadanlıq, 48 saatda redaktə.' });
  await addProduct(rauf, { name: 'Regional çatdırılma', key: 'çatdırılma xidməti', cat: 'catdirilma', unit: 'qutu', price: 1, min: 20, cap: 3000, desc: 'Şəki–Bakı və regionlararası çatdırılma.' });
  await addProduct(leyla, { name: 'Tədbir dekorasiyası', key: 'suvenir', cat: 'dekorasiya', unit: 'tədbir', price: 450, cap: 6, desc: 'Masa və səhnə tərtibatı.' });
  await addProduct(rena, { name: 'Məktəbli forması tikişi', key: 'tikiş xidməti', cat: 'derzilik', unit: 'ədəd', price: 22, cap: 600, desc: 'Ölçüyə görə tikiş.' });
  await addProduct(resad, { name: 'Şalvar tikişi', key: 'tikiş xidməti', cat: 'derzilik', unit: 'ədəd', price: 20, cap: 600, desc: 'Kişi və qadın şalvarları.' });
  const sectorProducts: Record<string, [string, string, string, number][]> = {
    sirniyyat: [['Paxlava', 'paxlava', 'kq', 17]], aricilik: [['Təbii bal', 'bal', 'kq', 22]], derzilik: [['Tikiş xidməti', 'tikiş xidməti', 'ədəd', 21]],
    qablasdirma: [['Hədiyyə qutusu', 'qutu', 'ədəd', 1]], senetkarliq: [['Mis suvenir', 'suvenir', 'ədəd', 12], ['Kəlağayı', 'suvenir', 'ədəd', 35]],
    'meyve-qurutma': [['Alça qurusu', 'quru meyvə', 'kq', 14], ['Ərik qurusu', 'quru meyvə', 'kq', 16]], 'sud-mehsullari': [['Kənd pendiri', 'pendir', 'kq', 11], ['Təbii süd', 'süd', 'litr', 1.6]],
    istixana: [['Pomidor', 'pomidor', 'kq', 1.8], ['Xiyar', 'xiyar', 'kq', 1.4]], xalcaciliq: [['Əl toxuması xalça', 'xalça', 'm²', 180]], fotoqrafiya: [['Fotoçəkiliş', 'foto xidməti', 'saat', 50]],
    dekorasiya: [['Dekorasiya', 'suvenir', 'tədbir', 350]], catdirilma: [['Çatdırılma', 'çatdırılma xidməti', 'sifariş', 5]], usta: [['Təmir xidməti', 'tikiş xidməti', 'saat', 15]],
  };
  const userRows = await Q<{ id: number; sector: string }>(`SELECT id, sector FROM users WHERE id = ANY($1)`, [others]);
  for (const u of userRows) {
    for (const [name, key, unit, base] of sectorProducts[u.sector] ?? []) {
      await addProduct(u.id, { name, key, cat: u.sector, unit, price: Math.round(base * (0.85 + R() * 0.3) * 100) / 100, cap: rint(50, 400), desc: 'Yerli istehsal.' });
    }
  }

  // ---------- Aygünün maliyyə tarixçəsi (6 ay) ----------
  const season = (m: number) => (m === 2 ? 1.9 : m === 11 ? 1.5 : m === 8 ? 1.1 : 1);
  for (let back = 5; back >= 0; back--) {
    const now = new Date();
    const month = new Date(now.getFullYear(), now.getMonth() - back, 1);
    const daysInMonth = back === 0 ? now.getDate() : new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const sf = season(month.getMonth());
    const salesCount = Math.round((back === 0 ? 9 : 15) * sf);
    for (let i = 0; i < salesCount; i++) {
      const d = new Date(month.getFullYear(), month.getMonth(), rint(1, daysInMonth));
      const kg = rint(4, 9);
      const price = pick([16, 18]);
      await Q(`INSERT INTO transactions(user_id,type,category,amount,qty,unit,item,item_key,description,tx_date,source) VALUES ($1,'income','Satış',$2,$3,'kq',$4,'paxlava',$5,$6,'manual')`,
        [aygun, kg * price, kg, price === 18 ? 'Şəki paxlavası' : 'Şəkərbura', 'Yerli müştəriyə satış', iso(d)]);
    }
    const exp: [string, string, string, number, number, string][] = [
      ['Xammal', 'Bal', 'bal', 20, 25, 'kq'], ['Xammal', 'Un', 'un', 50, 1.1, 'kq'], ['Xammal', 'Şəkər tozu', 'şəkər', 30, 1.6, 'kq'],
      ['Xammal', 'Qoz ləpəsi', 'qoz', 5, 14, 'kq'], ['Xammal', 'Kərə yağı', 'kərə yağı', 8, 12, 'kq'], ['Qablaşdırma', 'Karton qutu', 'qutu', 100, 1.2, 'ədəd'],
    ];
    const scale = back === 0 ? 0.6 : sf > 1.2 ? 1.4 : 1;
    for (const [cat, item, key, qty, price, unit] of exp) {
      const qn = key === 'bal' && back > 0 ? qty : Math.round(qty * scale);
      await Q(`INSERT INTO transactions(user_id,type,category,amount,qty,unit,item,item_key,counterparty,description,tx_date) VALUES ($1,'expense',$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [aygun, cat, Math.round(qn * price * 100) / 100, qn, unit, item, key, key === 'bal' ? 'Şəki bazarı' : 'Topdan satış mağazası', `${item} alışı`, iso(new Date(month.getFullYear(), month.getMonth(), Math.min(daysInMonth, rint(2, 10))))]);
    }
    await Q(`INSERT INTO transactions(user_id,type,category,amount,description,tx_date) VALUES ($1,'expense','Kommunal',$2,'Elektrik və qaz',$3), ($1,'expense','Nəqliyyat',$4,'Bazar və çatdırılma',$3)`,
      [aygun, rint(55, 80), iso(new Date(month.getFullYear(), month.getMonth(), Math.min(daysInMonth, 15))), rint(30, 60)]);
  }
  await Q(`INSERT INTO transactions(user_id,type,category,amount,counterparty,description,tx_date,due_date) VALUES ($1,'debt_given','Satış',80,'Qonşu kafe','Nisyə verilmiş 5 kq paxlava',$2,$3)`, [aygun, daysFrom(-12), daysFrom(5)]);
  // Digər şirniyyatçılar da bal alır (B2B: Elvin üçün potensial alıcılar)
  for (const cid of confIds.slice(0, 5)) {
    await Q(`INSERT INTO transactions(user_id,type,category,amount,qty,unit,item,item_key,counterparty,description,tx_date) VALUES ($1,'expense','Xammal',$2,$3,'kq','Bal','bal','Bazar','Bal alışı',$4)`,
      [cid, 15 * (24 + rint(0, 2)), 15, daysFrom(-rint(3, 25))]);
  }
  for (const cid of [elvin, nigar, rena, resad, ...confIds.slice(0, 4)]) {
    for (let back = 3; back >= 0; back--) {
      await Q(`INSERT INTO transactions(user_id,type,category,amount,description,tx_date) VALUES ($1,'income','Satış',$2,'Satış',$3), ($1,'expense','Xammal',$4,'Xammal',$3)`,
        [cid, rint(700, 1800), daysFrom(-back * 30 - rint(1, 10)), rint(300, 800)]);
    }
  }

  // Anbar
  for (const [name, key, qty, unit, min, cost] of [['Un', 'un', 40, 'kq', 25, 1.1], ['Şəkər tozu', 'şəkər', 12, 'kq', 20, 1.6], ['Bal', 'bal', 6, 'kq', 10, 25], ['Qoz ləpəsi', 'qoz', 8, 'kq', 5, 14], ['Kərə yağı', 'kərə yağı', 9, 'kq', 6, 12], ['Karton qutu', 'qutu', 120, 'ədəd', 200, 1.2]] as const)
    await Q('INSERT INTO inventory(user_id,name,item_key,qty,unit,min_qty,unit_cost) VALUES ($1,$2,$3,$4,$5,$6,$7)', [aygun, name, key, qty, unit, min, cost]);

  // ---------- Sifarişlər ----------
  async function addOrder(o: { customer: number; title: string; cat: string; desc: string; budget?: number; deadline: string; region: string; type: string; status: string; items: [string, string, string, number, string, number?][]; maxEx?: number; quality?: string; created?: number }) {
    const r = await Q<{ id: number }>(`INSERT INTO orders(customer_id,title,category,description,budget,deadline,delivery_region_id,delivery_address,type,status,max_executors,quality_requirements,advance_pct,created_at)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,30, now() - ($13 || ' days')::interval) RETURNING id`,
      [o.customer, o.title, o.cat, o.desc, o.budget ?? null, o.deadline, regionId[o.region], `${byCode.get(o.region)!.name}, ofis ünvanı`, o.type, o.status, o.maxEx ?? 5, o.quality ?? null, o.created ?? 1]);
    const itemIds: number[] = [];
    for (const [name, cat, key, qty, unit, tp] of o.items) {
      const it = await Q<{ id: number }>('INSERT INTO order_items(order_id,name,category,item_key,qty,unit,target_price) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id', [r[0].id, name, cat, key, qty, unit, tp ?? null]);
      itemIds.push(it[0].id);
    }
    return { id: r[0].id, itemIds };
  }

  // 1) Əsas ssenari: 1000 dəst → 5 sahibkar
  await addOrder({ customer: ulduz, title: 'Yeni il korporativ hədiyyəsi: 1000 bayram şirniyyat dəsti', cat: 'sirniyyat', type: 'collective', status: 'open', deadline: daysFrom(16), region: 'BA', budget: 5600, maxEx: 5,
    desc: 'Əməkdaşlar üçün 1000 ədəd hədiyyəlik şirniyyat dəsti. Hər dəst 0,5 kq: paxlava, şəkərbura, qoğal. Vahid qablaşdırma tələb olunur.', quality: 'Çəki ±3%, vahid qablaşdırma, istehsal tarixi etiketdə, 15 gün saxlanma müddəti',
    items: [['Bayram şirniyyat dəsti (0,5 kq)', 'sirniyyat', 'paxlava', 1000, 'dəst', 5.4]] });
  // 2) Çoxkomponentli Novruz hədiyyə qutusu
  await addOrder({ customer: ulduz, title: 'Novruz hədiyyə qutusu — 1000 ədəd (çoxkomponentli)', cat: 'sirniyyat', type: 'collective', status: 'open', deadline: daysFrom(80), region: 'BA', budget: 15000, maxEx: 4,
    desc: 'Novruz bayramı üçün 1000 hədiyyə qutusu: şirniyyat dəsti, kiçik bal qabı, suvenir, qutu və çatdırılma. Hər komponent ayrıca icraçılara bölünəcək.', quality: 'Bütün komponentlər vahid dizaynda',
    items: [['Şirniyyat dəsti', 'sirniyyat', 'paxlava', 1000, 'dəst', 5], ['Kiçik bal qabı (50 q)', 'aricilik', 'bal', 1000, 'ədəd', 4], ['Suvenir', 'senetkarliq', 'suvenir', 1000, 'ədəd', 3], ['Hədiyyə qutusu', 'qablasdirma', 'qutu', 1000, 'ədəd', 2], ['Çatdırılma', 'catdirilma', 'çatdırılma xidməti', 1000, 'qutu', 1]] });
  // 3) Açıq tenderlər
  const t1 = await addOrder({ customer: otel, title: 'Otel üçün aylıq 50 kq təbii bal', cat: 'aricilik', type: 'open', status: 'open', deadline: daysFrom(20), region: 'SA', budget: 1100, items: [['Təbii dağ balı', 'aricilik', 'bal', 50, 'kq', 22]], desc: 'Səhər yeməyi üçün laboratoriya analizi olunmuş bal.' });
  await addOrder({ customer: restoran, title: 'Restoran şəbəkəsi üçün 300 kq paxlava', cat: 'sirniyyat', type: 'open', status: 'open', deadline: daysFrom(15), region: 'BA', budget: 5400, items: [['Paxlava', 'sirniyyat', 'paxlava', 300, 'kq', 18]], desc: 'Yeni il menyusu üçün. Mərhələli çatdırılma mümkündür.' });
  await addOrder({ customer: tedbir, title: 'Korporativ forum üçün fotoçəkiliş və dekorasiya', cat: 'fotoqrafiya', type: 'open', status: 'open', deadline: daysFrom(25), region: 'BA', budget: 1800, items: [['Fotoçəkiliş', 'fotoqrafiya', 'foto xidməti', 8, 'saat', 60], ['Səhnə dekorasiyası', 'dekorasiya', 'suvenir', 1, 'tədbir', 500]], desc: '2 günlük forum.' });
  await addOrder({ customer: otel, title: 'Əməkdaş forması — 60 dəst', cat: 'derzilik', type: 'open', status: 'open', deadline: daysFrom(30), region: 'SA', budget: 1500, items: [['Əməkdaş forması', 'derzilik', 'tikiş xidməti', 60, 'dəst', 24]], desc: 'Otel personalı üçün.' });
  // Bir arıçı təklifi
  await Q('INSERT INTO bids(order_id,order_item_id,entrepreneur_id,qty,unit_price,lead_days,note) VALUES ($1,$2,$3,50,21,3,$4)', [t1.id, t1.itemIds[0], bees[2], 'Analiz sənədi ilə']);

  // 4) İcrada olan sifariş (Aygün)
  const ip = await addOrder({ customer: restoran, title: 'Restoran üçün 150 kq şəkərbura', cat: 'sirniyyat', type: 'direct', status: 'in_progress', deadline: daysFrom(6), region: 'BA', items: [['Şəkərbura', 'sirniyyat', 'paxlava', 150, 'kq', 16]], desc: 'Bayram menyusu üçün.', created: 8 });
  const ipA = await Q<{ id: number }>(`INSERT INTO allocations(order_id,order_item_id,entrepreneur_id,qty,unit_price,amount,distance_km,score,risk,due_date,status,progress)
    VALUES ($1,$2,$3,150,16,2400,$4,0.82,'low',$5,'in_progress',40) RETURNING id`, [ip.id, ip.itemIds[0], aygun, 290, daysFrom(6)]);
  await addContract(Q, { order: ip.id, alloc: ipA[0].id, a: restoran, b: aygun, amount: 2400, title: 'Şəkərbura tədarükü müqaviləsi', signed: true, daysAgo: 7 });
  await Q(`INSERT INTO payments(order_id,allocation_id,payer_id,payee_id,kind,amount,commission,status,provider_ref,created_at) VALUES ($1,$2,$3,$4,'escrow',2400,72,'held','DEMO-ESC-0001', now() - interval '6 days')`, [ip.id, ipA[0].id, restoran, aygun]);

  // 5) Tamamlanmış sifarişlər (tarixçə, rəylər, ödənişlər)
  const done: [number, number, string, number, number, string][] = [
    [otel, aygun, 'Otel üçün 200 kq paxlava', 200, 17, 'paxlava'], [ulduz, confIds[1], 'Ofis tədbiri üçün 400 şirniyyat dəsti', 400, 5.3, 'paxlava'],
    [restoran, bees[0], '40 kq dağ balı', 40, 20, 'bal'], [tedbir, murad, 'Konfrans fotoçəkilişi', 10, 60, 'foto xidməti'], [ulduz, nigar, '1500 hədiyyə qutusu', 1500, 0.9, 'qutu'], [otel, rena, '40 dəst əməkdaş forması', 40, 23, 'tikiş xidməti'],
  ];
  let k = 0;
  for (const [cust, ent, title, qty, price, key] of done) {
    k++;
    const sector = (await Q<{ sector: string }>('SELECT sector FROM users WHERE id=$1', [ent]))[0].sector;
    const o = await addOrder({ customer: cust, title, cat: sector, type: 'direct', status: 'completed', deadline: daysFrom(-20 * k), region: 'BA', items: [[title, sector, key, qty, 'ədəd', price]], desc: 'Tamamlanmış sifariş.', created: 30 * k + 10 });
    await Q(`UPDATE orders SET completed_at = now() - ($2 || ' days')::interval WHERE id=$1`, [o.id, 20 * k]);
    const amount = qty * price;
    const a = await Q<{ id: number }>(`INSERT INTO allocations(order_id,order_item_id,entrepreneur_id,qty,unit_price,amount,status,progress,due_date) VALUES ($1,$2,$3,$4,$5,$6,'completed',100,$7) RETURNING id`, [o.id, o.itemIds[0], ent, qty, price, amount, daysFrom(-20 * k)]);
    await addContract(Q, { order: o.id, alloc: a[0].id, a: cust, b: ent, amount, title: `${title} — tədarük müqaviləsi`, signed: true, daysAgo: 30 * k + 5 });
    await Q(`INSERT INTO payments(order_id,allocation_id,payer_id,payee_id,kind,amount,commission,status,provider_ref,created_at,released_at) VALUES ($1,$2,$3,$4,'escrow',$5,$6,'released',$7, now() - ($8 || ' days')::interval, now() - ($9 || ' days')::interval)`,
      [o.id, a[0].id, cust, ent, amount, Math.round(amount * 0.03 * 100) / 100, `DEMO-ESC-${1000 + k}`, 30 * k, 20 * k]);
    await Q(`INSERT INTO quality_checks(allocation_id,inspector_id,checklist,sample_size,defects,result,note,created_at) VALUES ($1,$2,$3,20,$4,'pass','Nümunələr tələblərə uyğundur', now() - ($5 || ' days')::interval)`,
      [a[0].id, cust, JSON.stringify({ miqdar: true, qablasdirma: true, keyfiyyet: true, etiket: true, vaxtinda: k % 3 !== 0 }), k % 2, 20 * k]);
    const s1 = { keyfiyyet: 5, vaxt: k % 3 === 0 ? 4 : 5, unsiyyet: 5, deyer: 4 };
    const s2 = { odenis: 5, aydinliq: 4, unsiyyet: 5 };
    const comments = ['Keyfiyyət əla idi, vaxtında təhvil verdi.', 'Çox səliqəli qablaşdırma, yenə sifariş edəcəyik.', 'Təbii məhsul, sənədləri tam idi.', 'Peşəkar yanaşma.', 'Çap keyfiyyəti yüksəkdir.', 'Ölçülər dəqiq tutuldu.'];
    await Q(`INSERT INTO reviews(order_id,from_user,to_user,direction,scores,rating,comment,published,created_at) VALUES ($1,$2,$3,'customer_to_executor',$4,$5,$6,true, now() - ($8 || ' days')::interval), ($1,$3,$2,'executor_to_customer',$7,4.67,'Ödəniş vaxtında edildi, tələblər aydın idi.',true, now() - ($8 || ' days')::interval)`,
      [o.id, cust, ent, JSON.stringify(s1), (s1.keyfiyyet + s1.vaxt + s1.unsiyyet + s1.deyer) / 4, comments[k - 1], JSON.stringify(s2), 19 * k]);
  }

  // ---------- Resurs paylaşımı ----------
  await Q(`INSERT INTO resource_posts(user_id,kind,sector,title,qty,unit,price,until_date) VALUES
    ($1,'request','derzilik','Əlavə 20 məhsulun tikişinə ehtiyac var',20,'ədəd',100,$3),
    ($2,'offer','derzilik','Gündə 20 məhsul boş tikiş gücü',20,'ədəd/gün',5,$4),
    ($5,'request','sirniyyat','Yeni il üçün əlavə 60 dəst şirniyyat lazımdır',60,'dəst',300,$6)`,
    [resad, rena, daysFrom(10), daysFrom(30), confIds[0], daysFrom(8)]);
  await Q(`INSERT INTO resource_posts(user_id,kind,sector,title,qty,unit,price,until_date) VALUES ($1,'offer','qablasdirma','Kəsmə-çap maşını həftədə 2 gün boşdur',2,'gün/həftə',40,$2)`, [nigar, daysFrom(45)]);

  // ---------- Fürsətlər ----------
  const opp: [string, string, string, string, string, number, number][] = [
    ['SA', 'sirniyyat', 'festival', 'Şəki “İpək Yolu” qış yarmarkası', 'Yerli istehsalçılar üçün satış guşələri. Şirniyyat və suvenir satışı üçün müraciət açıqdır.', 10, 3000],
    ['SA', 'sirniyyat', 'hotel', 'Otel yerli şirniyyat təchizatçısı axtarır', 'Şəkidə 80 otaqlı otel səhər yeməyi üçün həftəlik 20 kq paxlava tədarükçüsü axtarır.', 14, 1600],
    ['BA', 'sirniyyat', 'corporate', 'Yeni il korporativ hədiyyələri mövsümü', 'Bakıda şirkətlər əməkdaş hədiyyələri üçün toplu sifarişlər verir. Kollektiv sifarişlərə qoşulun.', 9, 8000],
    ['BA', 'sirniyyat', 'season', 'Novruz bayramına 3 ay qalıb', 'Şirniyyata tələb adətən mart ayında kəskin artır. Xammalı indidən planlaşdırın.', 85, 0],
    ['QAB', 'sirniyyat', 'restaurant', 'Qəbələdə yeni restoran açılır', 'Milli şirniyyatlar üçün yerli təchizatçı axtarılır.', 21, 900],
    ['SA', 'derzilik', 'season', 'Məktəb mövsümünə hazırlıq', 'Forma sifarişləri adətən iyul–avqust aylarında artır.', 200, 0],
    ['SA', 'aricilik', 'hotel', 'Otel təbii bal tədarükü', 'Aylıq 50 kq bal üçün açıq tender platformada dərc olunub.', 20, 1100],
    ['QBA', 'meyve-qurutma', 'export', 'Quru meyvə üçün topdan alıcı', 'Bakı supermarketlər şəbəkəsi qablaşdırılmış quru meyvə təchizatçısı axtarır.', 30, 4500],
    ['LA', 'istixana', 'restaurant', 'Restoranlar üçün tərəvəz tədarükü', 'Lənkəranda 3 restoran gündəlik pomidor və xiyar təchizatı istəyir.', 15, 2200],
    ['BA', 'fotoqrafiya', 'corporate', 'Korporativ forum fotoqraf axtarır', '2 günlük forum üçün fotoçəkiliş.', 25, 1200],
    ['BA', 'dekorasiya', 'corporate', 'Yeni il tədbirləri üçün dekorasiya', 'Ofis tədbirləri üçün dekor xidmətinə tələb yüksəkdir.', 12, 2500],
    ['SMI', 'aricilik', 'festival', 'Şamaxı bal festivalı', 'Arıçılar üçün sərgi-satış.', 120, 2000],
    ['QUS', 'xalcaciliq', 'export', 'Xalça ixracı üçün tərəfdaş', 'Ticarət şirkəti əl toxuması xalçalar üçün istehsalçı axtarır.', 40, 9000],
    ['GA', 'senetkarliq', 'festival', 'Gəncə sənətkarlıq sərgisi', 'Suvenir istehsalçıları üçün pulsuz stend.', 35, 1500],
    ['ZAQ', 'sud-mehsullari', 'hotel', 'Turizm kompleksi süd məhsulları alır', 'Pendir və qatıq üçün həftəlik tədarük.', 18, 1300],
  ];
  for (const [reg, sector, kind, title, desc, days, val] of opp)
    await Q('INSERT INTO opportunities(region_id,sector,kind,title,description,source,deadline,value_estimate) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)', [regionId[reg], sector, kind, title, desc, pick(['Açıq elan', 'Tədbir təqvimi', 'Tərəfdaş satınalma sorğusu', 'Mövsüm təqvimi']), daysFrom(days), val || null]);

  // ---------- Regional tələbat (sintetik) ----------
  const fixedDemand: Record<string, Record<string, number>> = { SA: { derzilik: 55, sirniyyat: 80 }, QBA: { 'meyve-qurutma': 88 }, LA: { qablasdirma: 85, istixana: 80 }, GA: { fotoqrafiya: 30 }, SMI: { aricilik: 86 }, BA: { fotoqrafiya: 75, dekorasiya: 82, sirniyyat: 90, catdirilma: 92 } };
  for (const code of Object.keys(regionId)) {
    for (const s of SECTORS) {
      const d = fixedDemand[code]?.[s.key] ?? rint(18, 78);
      await Q('INSERT INTO region_demand(region_id,sector,demand_index,trend) VALUES ($1,$2,$3,$4)', [regionId[code], s.key, d, pick(['artır', 'sabit', 'sabit', 'azalır'])]);
    }
  }

  // ---------- Sənəd (yoxlama növbəsi üçün) ----------
  const pdf = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 120]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj 4 0 obj<</Length 60>>stream\nBT /F1 14 Tf 20 60 Td (DEMO VOEN SEHADETNAMESI) Tj ET\nendstream endobj 5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF').toString('base64');
  const pending = await Q<{ id: number }>(`SELECT id FROM users WHERE verification_status='pending'`);
  for (const p of pending) await Q(`INSERT INTO documents(user_id,kind,filename,mime,size,data) VALUES ($1,'voen','voen-sehadetname.pdf','application/pdf',$2,$3)`, [p.id, pdf.length, pdf]);

  // ---------- Başlanğıc bildirişlər ----------
  const n = (u: number, title: string, body: string, link: string, kind = 'info') => Q('INSERT INTO notifications(user_id,title,body,link,kind) VALUES ($1,$2,$3,$4,$5)', [u, title, body, link, kind]);
  await n(aygun, 'Xammal tükənir', 'Şəkər tozu, bal və karton qutu minimum həddən aşağıdır.', '/panel/kataloq', 'warning');
  await n(aygun, 'Yeni B2B təklif', 'Sizdən təxminən 4 km məsafədə bal daha ucuz təklif olunur. Aylıq qənaət: 120 ₼.', '/panel/terefdasliq', 'ai');
  await n(aygun, 'Açıq tender', 'Restoran şəbəkəsi 300 kq paxlava üçün təklif qəbul edir.', '/panel/tenderler', 'order');
  await n(ulduz, 'Sifariş dərc olundu', '“1000 bayram şirniyyat dəsti” sifarişi AI bölgüsünə hazırdır.', '/panel/sifarislerim', 'order');
  await n(admin, 'Yoxlama növbəsi', `${pending.length} profil verifikasiya gözləyir.`, '/panel/admin/verifikasiya', 'warning');
  await Q(`INSERT INTO contact_requests(name,contact,kind,note) VALUES ('Səməd Vəliyev','+994551234567','Dövlət qurumu','Regional tələbat xəritəsi ilə bağlı görüş istəyirik.'), ('Aynur Məlikova','aynur@example.az','Sahibkaram','Premium paket haqqında məlumat.')`);

  void [admin, leyla, rauf, murad];
}

async function addContract(Q: Db['query'], c: { order: number; alloc: number; a: number; b: number; amount: number; title: string; signed: boolean; daysAgo: number }) {
  const { buildContractBody, contractHash } = await import('./engine/contracts');
  const body = await buildContractBody(Q, { orderId: c.order, allocationId: c.alloc, partyA: c.a, partyB: c.b, amount: c.amount });
  const number = `HS-${new Date().getFullYear()}-${String(c.alloc).padStart(5, '0')}`;
  await Q(`INSERT INTO contracts(number,order_id,allocation_id,party_a,party_b,title,body,amount,status,signed_a_at,signed_b_at,hash,created_at)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9, now() - ($10 || ' days')::interval, now() - ($10 || ' days')::interval, $11, now() - ($10 || ' days')::interval)`,
    [number, c.order, c.alloc, c.a, c.b, c.title, body, c.amount, c.signed ? 'signed' : 'sent', c.daysAgo, contractHash(body)]);
}
