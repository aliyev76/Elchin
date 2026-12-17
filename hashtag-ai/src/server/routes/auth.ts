import { register } from '../router';
import { q, one, tx } from '@/lib/db';
import { body, str, num, ApiError, need } from '@/lib/http';
import { createSession, destroySession, getUser, requireUser, audit } from '@/lib/auth';
import { hashPassword, verifyPassword, otpCode, sha256 } from '@/lib/crypto';
import { checkVoen, sendMessage, isDemo, integrationStatus } from '@/lib/integrations';
import { SECTORS } from '@/lib/constants';
import { notify } from '@/lib/notify';
import { detectItemKey } from '@/lib/constants';

register([
  ['GET', '/meta', async () => {
    const regions = await q('SELECT id, code, name, econ_region, lat, lng FROM regions ORDER BY name');
    const info = await q<any>('SELECT key, value FROM system_info');
    return { regions, sectors: SECTORS, integrations: integrationStatus(), system: Object.fromEntries(info.map((i) => [i.key, i.value])) };
  }],

  ['POST', '/auth/login', async ({ req }) => {
    const b = await body(req);
    const login = str(b.email, 'E-poçt və ya telefon').toLowerCase();
    const u = await one<any>('SELECT * FROM users WHERE lower(email)=$1 OR phone=$1', [login]);
    if (!u || !verifyPassword(String(b.password ?? ''), u.password_hash)) throw new ApiError(401, 'E-poçt və ya şifrə yanlışdır');
    if (u.is_blocked) throw new ApiError(403, 'Hesabınız bloklanıb. Dəstək xidməti ilə əlaqə saxlayın.');
    await createSession(u.id);
    await audit(u.id, 'login');
    return { ok: true, role: u.role };
  }],

  ['POST', '/auth/logout', async () => {
    await destroySession();
    return { ok: true };
  }],

  ['GET', '/auth/me', async () => ({ user: await getUser() })],

  // Telefon təsdiqi — SMS kodu (demo rejimdə kod cavabda qaytarılır)
  ['POST', '/auth/otp', async ({ req }) => {
    const b = await body(req);
    const phone = str(b.phone, 'Telefon').replace(/\s/g, '');
    if (!/^\+994\d{9}$/.test(phone)) throw new ApiError(400, 'Telefon nömrəsi +994XXXXXXXXX formatında olmalıdır');
    if (await one('SELECT 1 FROM users WHERE phone=$1', [phone])) throw new ApiError(400, 'Bu nömrə ilə artıq hesab var');
    const code = otpCode();
    await q(`INSERT INTO otp_codes(target,purpose,code_hash,expires_at) VALUES ($1,'register',$2, now() + interval '10 minutes')`, [phone, sha256(code)]);
    await sendMessage('sms', null, phone, `Hashtag AI qeydiyyat kodu: ${code}`);
    return { sent: true, demo_code: isDemo('sms') ? code : undefined };
  }],

  ['POST', '/auth/otp/verify', async ({ req }) => {
    const b = await body(req);
    const phone = str(b.phone, 'Telefon').replace(/\s/g, '');
    const row = await one<any>(`SELECT * FROM otp_codes WHERE target=$1 AND purpose='register' AND NOT used AND expires_at>now() ORDER BY id DESC LIMIT 1`, [phone]);
    if (!row || row.code_hash !== sha256(String(b.code ?? '').trim())) throw new ApiError(400, 'Kod yanlışdır və ya vaxtı bitib');
    return { verified: true };
  }],

  ['POST', '/voen/check', async ({ req }) => {
    const b = await body(req);
    return checkVoen(str(b.voen, 'VÖEN'));
  }],

  ['POST', '/auth/register', async ({ req }) => {
    const b = await body(req);
    const email = str(b.email, 'E-poçt').toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new ApiError(400, 'E-poçt ünvanı düzgün deyil');
    const password = str(b.password, 'Şifrə', { min: 8 });
    const phone = str(b.phone, 'Telefon').replace(/\s/g, '');
    const code = str(b.otp, 'SMS kodu');
    const otp = await one<any>(`SELECT * FROM otp_codes WHERE target=$1 AND purpose='register' AND NOT used AND expires_at>now() ORDER BY id DESC LIMIT 1`, [phone]);
    if (!otp || otp.code_hash !== sha256(code)) throw new ApiError(400, 'Telefon təsdiqlənməyib — SMS kodunu yenidən alın');
    if (await one('SELECT 1 FROM users WHERE lower(email)=$1', [email])) throw new ApiError(400, 'Bu e-poçt artıq qeydiyyatdadır');
    const accountType = str(b.account_type, 'Hesab növü');
    if (!['individual', 'legal', 'customer', 'supplier'].includes(accountType)) throw new ApiError(400, 'Hesab növü yanlışdır');
    const role = accountType === 'customer' ? 'customer' : 'entrepreneur';
    const fullName = str(b.full_name, 'Ad, soyad / Şirkətin adı', { min: 3, max: 120 });
    const voen = b.voen ? String(b.voen).replace(/\s/g, '') : null;
    let voenFound = false;
    if (voen) {
      const v = await checkVoen(voen);
      if (!v.valid) throw new ApiError(400, v.message);
      voenFound = v.found;
    } else if (accountType !== 'individual') throw new ApiError(400, 'Hüquqi şəxslər və sifarişçilər üçün VÖEN məcburidir');
    const regionId = num(b.region_id, 'Rayon', { int: true });
    const region = need(await one<any>('SELECT * FROM regions WHERE id=$1', [regionId]), 'Rayon tapılmadı', 400);
    const sector = role === 'entrepreneur' ? str(b.sector, 'Fəaliyyət sahəsi') : null;
    if (sector && !SECTORS.some((s) => s.key === sector)) throw new ApiError(400, 'Fəaliyyət sahəsi yanlışdır');
    const docs: { kind: string; filename: string; mime: string; data: string }[] = Array.isArray(b.documents) ? b.documents : [];
    for (const d of docs) {
      if (!/^(application\/pdf|image\/(png|jpeg|jpg))$/.test(d.mime)) throw new ApiError(400, 'Yalnız PDF, PNG və JPG faylları qəbul olunur');
      if (d.data.length > 14_000_000) throw new ApiError(400, 'Fayl 10 MB-dan böyük ola bilməz');
    }
    const status = voen || docs.length ? 'pending' : 'unverified';
    const userId = await tx(async (Q) => {
      const [u] = await Q<{ id: number }>(
        `INSERT INTO users(email,phone,password_hash,role,account_type,full_name,company_name,voen,legal_form,vat_payer,legal_address,address,region_id,lat,lng,sector,signatory,iban,whatsapp,equipment,capacity_daily,monthly_sales,monthly_target,is_self_employed,beneficiary_no,verification_status,on_time_rate)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,0.9) RETURNING id`,
        [email, phone, hashPassword(password), role, accountType, fullName, accountType === 'individual' ? null : fullName, voen, b.legal_form || (accountType === 'individual' ? 'Fərdi sahibkar' : 'MMC'), !!b.vat_payer,
          b.legal_address || null, b.address || null, regionId, Number(b.lat) || region.lat, Number(b.lng) || region.lng, sector, b.signatory || null, b.iban || null, b.whatsapp || phone, b.equipment || null,
          Number(b.capacity_daily) || 0, Number(b.monthly_sales) || 0, Number(b.monthly_target) || 0, !!b.is_self_employed, b.beneficiary_no || null, status],
      );
      for (const d of docs) await Q('INSERT INTO documents(user_id,kind,filename,mime,size,data) VALUES ($1,$2,$3,$4,$5,$6)', [u.id, d.kind || 'voen', d.filename, d.mime, Math.round((d.data.length * 3) / 4), d.data]);
      const products: any[] = Array.isArray(b.products) ? b.products.slice(0, 10) : [];
      for (const p of products) {
        if (!p?.name || !(Number(p.price) > 0)) continue;
        await Q('INSERT INTO products(owner_id,name,item_key,category,unit,price,monthly_capacity,description) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
          [u.id, String(p.name).slice(0, 120), detectItemKey(p.name), sector, p.unit || 'ədəd', Number(p.price), Number(p.monthly_capacity) || 0, p.description || null]);
      }
      await Q('UPDATE otp_codes SET used=true WHERE id=$1', [otp.id]);
      return u.id;
    });
    await createSession(userId);
    await audit(userId, 'register', 'user', userId, { voenFound });
    await notify(userId, { title: 'Xoş gəlmisiniz!', body: status === 'pending' ? 'Profiliniz yoxlamaya göndərildi. Bu arada AI köməkçi və maliyyə uçotundan istifadə edə bilərsiniz.' : 'Tender və ödənişlər üçün VÖEN və sənədlərinizi profil bölməsində əlavə edin.', link: '/panel', kind: 'success' });
    if (status === 'pending') {
      const admins = await q<any>(`SELECT id FROM users WHERE role='admin'`);
      for (const a of admins) await notify(a.id, { title: 'Yeni profil yoxlama gözləyir', body: fullName, link: '/panel/admin/verifikasiya', kind: 'warning' });
    }
    return { ok: true, role };
  }],

  ['GET', '/profile', async () => {
    const u = await requireUser();
    const p = await one<any>(`SELECT u.*, r.name AS region_name FROM users u LEFT JOIN regions r ON r.id=u.region_id WHERE u.id=$1`, [u.id]);
    delete p.password_hash;
    const docs = await q('SELECT id, kind, filename, mime, size, created_at FROM documents WHERE user_id=$1', [u.id]);
    return { profile: p, documents: docs };
  }],

  ['PATCH', '/profile', async ({ req }) => {
    const u = await requireUser();
    const b = await body(req);
    const allowed = ['full_name', 'company_name', 'legal_address', 'address', 'signatory', 'iban', 'whatsapp', 'equipment', 'capacity_daily', 'monthly_sales', 'monthly_target', 'notify_channels', 'region_id', 'vat_payer', 'legal_form', 'is_self_employed', 'beneficiary_no'];
    const sets: string[] = [];
    const params: unknown[] = [u.id];
    const add = (col: string, v: unknown) => {
      params.push(v);
      sets.push(`${col}=$${params.length}`);
    };
    for (const k of allowed) if (b[k] !== undefined) add(k, b[k] === '' ? null : b[k]);
    if (b.region_id) {
      const r = await one<any>('SELECT lat,lng FROM regions WHERE id=$1', [b.region_id]);
      if (r) {
        add('lat', r.lat);
        add('lng', r.lng);
      }
    }
    // Rəsmi məlumat (VÖEN) dəyişərsə profil yenidən yoxlanılır
    if (b.voen) {
      const v = await checkVoen(String(b.voen));
      if (!v.valid) throw new ApiError(400, v.message);
      add('voen', String(b.voen));
      sets.push(`verification_status='pending'`);
    }
    if (b.password) {
      if (String(b.password).length < 8) throw new ApiError(400, 'Şifrə ən azı 8 simvol olmalıdır');
      add('password_hash', hashPassword(String(b.password)));
    }
    if (!sets.length) return { ok: true };
    await q(`UPDATE users SET ${sets.join(', ')} WHERE id=$1`, params);
    await audit(u.id, 'profile_update');
    return { ok: true };
  }],

  ['POST', '/profile/documents', async ({ req }) => {
    const u = await requireUser();
    const b = await body(req);
    if (!/^(application\/pdf|image\/(png|jpeg|jpg))$/.test(b.mime)) throw new ApiError(400, 'Yalnız PDF, PNG və JPG faylları qəbul olunur');
    if (String(b.data).length > 14_000_000) throw new ApiError(400, 'Fayl 10 MB-dan böyük ola bilməz');
    await q('INSERT INTO documents(user_id,kind,filename,mime,size,data) VALUES ($1,$2,$3,$4,$5,$6)', [u.id, b.kind || 'voen', b.filename, b.mime, Math.round((String(b.data).length * 3) / 4), b.data]);
    await q(`UPDATE users SET verification_status='pending' WHERE id=$1 AND verification_status IN ('unverified','rejected')`, [u.id]);
    return { ok: true };
  }],

  ['GET', '/documents/:id', async ({ params }) => {
    const u = await requireUser();
    const d = need(await one<any>('SELECT * FROM documents WHERE id=$1', [Number(params.id)]));
    if (d.user_id !== u.id && u.role !== 'admin') throw new ApiError(403, 'İcazə yoxdur');
    return new Response(Buffer.from(d.data, 'base64'), { headers: { 'content-type': d.mime, 'content-disposition': `inline; filename="${encodeURIComponent(d.filename)}"` } });
  }],
]);
