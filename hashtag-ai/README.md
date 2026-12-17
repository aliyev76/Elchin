# Hashtag AI — Şəxsi biznes köməkçin

**Biznesini sən qur, idarə etməyə Hashtag kömək etsin!**

Özünüməşğulluq proqramının benefisiarları, mikro və fərdi sahibkarlar üçün Azərbaycan dilində süni intellekt əsaslı biznes platforması. Platformada maliyyə uçotu, qiymət analitikası, B2B tərəfdaşlıq, kollektiv sifarişlər, elektron müqavilə, təhlükəsiz ödəniş və regional tələbat xəritəsi bir yerdə toplanıb.

![AI kollektiv bölgü](docs/screenshots/03-ai-kollektiv-bolgu.jpg)

---

## 1. Sürətli başlanğıc

Tələb olunan: **Node.js 20+** (tövsiyə: 22).

### Variant A — quraşdırmadan, daxili verilənlər bazası ilə (ideaton üçün tövsiyə olunur)

```bash
npm install
cp .env.example .env.local     # DATABASE_URL boş qalsın
npm run dev
```

Brauzerdə **http://localhost:3000** ünvanını açın. İlk sorğuda verilənlər bazası avtomatik yaradılır və demo məlumatları yüklənir. Bu, 3–5 saniyə çəkir.
Bu rejimdə tam PostgreSQL mühərriki (PGlite, WebAssembly) işləyir. Məlumatlar `./.data` qovluğunda saxlanılır və server yenidən başladıqda itmir.

### Variant B — PostgreSQL + PostGIS (Docker)

```bash
docker compose up -d                       # postgis/postgis:16-3.4
cp .env.example .env.local
# .env.local faylında:
# DATABASE_URL=postgres://postgres:postgres@localhost:5432/hashtag
npm install
npm run db:setup                           # sxem + PostGIS + demo məlumatlar
npm run dev
```

PostGIS mövcud olduqda istifadəçilər üçün `geography(Point)` sütunu və GIST indeksi yaradılır, məsafələr `ST_Distance` ilə hesablanır. PostGIS olmayan PostgreSQL-də Haversine SQL funksiyası işləyir. Admin panelində hansı mühərrikin aktiv olduğu göstərilir.

### Produksiya rejimi

```bash
npm run build && npm start
```

### Demo məlumatları sıfırlamaq

```bash
npm run db:reset          # PostgreSQL rejimi
rm -rf .data              # daxili baza rejimi (növbəti sorğuda yenidən yaradılır)
```

---

## 2. Demo hesablar

Bütün hesablar üçün şifrə: **`Demo123!`**. Giriş səhifəsində hər hesaba bir kliklə daxil olmaq mümkündür.

| Rol | E-poçt | Kim |
|---|---|---|
| Sahibkar | `sahibkar@hashtag.az` | Aygün Məmmədova — şirniyyatçı, Şəki, özünüməşğulluq proqramının iştirakçısı |
| Sifarişçi | `sifarisci@hashtag.az` | Ulduz Korporativ Həllər MMC, Bakı |
| Administrator | `admin@hashtag.az` | Platforma idarəçisi |

Bazada həmçinin 90-dan çox sintetik sahibkar, 4 sifarişçi, 74 rayon, 129 məhsul, açıq tenderlər və tamamlanmış sifarişlər var. **Bütün şəxslər, şirkətlər və VÖEN-lər uydurmadır.**

---

## 3. İdeatonda 5 dəqiqəlik canlı nümayiş

1. **Ana səhifə** → “Tələbat xəritəsi”: rayonun üzərinə kursoru gətirin. Rayon qabarır, sağ paneldə onun statistikası görünür.
2. **Sifarişçi** kimi daxil olun → “Yeni il korporativ hədiyyəsi: 1000 bayram şirniyyat dəsti” → **AI ilə bölüşdür**.
   AI 12 namizədi təhlil edib 1000 dəsti 5 sahibkar arasında bölür. Hər pay üçün boş güc, qiymət, reytinq, məsafə, AI balı və risk göstərilir. → **Planı təsdiqlə**.
3. Sarı “Nümayiş rejimi” zolağındakı düymələrlə qarşı tərəflərin hərəkətlərini simulyasiya edin. Qəbul → SMS kodu ilə imza (demo kod ekranda göstərilir) → **Ödəniş et** (vəsait təhlükəsiz hesaba yatırılır) → təhvil.
4. Hər icraçı üçün **Yoxla** → keyfiyyət yoxlaması. Qüsur 5%-dən çox olduqda pay rədd edilir və düzəliş tələb olunur. Uğurlu yoxlamadan sonra ödəniş 3% komissiya çıxılmaqla icraçıya köçürülür. → İcraçıları qiymətləndirin.
5. **Sahibkar** (Aygün) kimi daxil olun:
   - **AI köməkçi**: mikrofonu basıb deyin: *“Dörd kilo paxlava satdım, kilosu on səkkiz manatdan”*. AI satışı çıxarır və təsdiqdən sonra uçota yazır.
   - **B2B tərəfdaşlıq**: *“Siz balı 25 ₼-a alırsınız, 3,7 km aralıda Elvin 19 ₼-a satır — ayda 120 ₼ qənaət”*.
   - **Biznes əkizi**: “İkinci avadanlıq alsam?” sualına 3 ssenari və özünüödəmə müddəti.
   - **Sifarişlərim**: kollektiv sifarişdən Aygünün payı, müqavilə və ödəniş vəziyyəti.
6. **Administrator** kimi daxil olun: dövriyyə, komissiya, verifikasiya növbəsi, keyfiyyət statistikası, inteqrasiyaların rejimi və CSV ixracı.

---

## 4. Modullar və səhifələr

| # | Modul | Harada |
|---|---|---|
| 1 | Landing page | `/` |
| 2 | Qeydiyyat və VÖEN yoxlaması (6 addım, SMS kodu, reyestr yoxlaması, sənəd yükləmə, qaralamanın yadda saxlanması) | `/qeydiyyat` |
| 3 | Sahibkar dashboardu | `/panel` (sahibkar) |
| 4 | Sifarişçi dashboardu | `/panel` (sifarişçi), `/panel/sifaris/yeni`, `/panel/sifaris/[id]` |
| 5 | Admin panel | `/panel` (admin), `/panel/admin/*` |
| 6 | AI biznes köməkçisi (mətn + səs, Azərbaycan dili) | `/panel/ai` |
| 7 | Maliyyə və mühasibatlıq (gəlir, xərc, borc, kateqoriyalar, CSV) | `/panel/maliyye` |
| 8 | Məhsul və xidmət kataloqu, anbar, AI marketoloq | `/panel/kataloq`, `/market` |
| 9 | Tender sistemi (açıq tender, təkliflər, qəbul/rədd) | `/panel/tenderler`, `/sifarisler` |
| 10 | AI B2B Matching | `/panel/terefdasliq` |
| 11 | AI Collective Order | `/panel/sifaris/[id]` |
| 12 | AI Opportunity Radar (+ kommersiya təklifi generatoru) | `/panel/radar` |
| 13 | AI Resource Sharing | `/panel/resurslar` |
| 14 | AI Business Twin | `/panel/ekiz` |
| 15 | İnteraktiv Azərbaycan xəritəsi (74 rayon, qabarma effekti, sağ panel, cədvəl görünüşü) | `/xerite`, `/panel/xerite` |
| 16 | Elektron müqavilələr (avtomatik şablon, SMS imza, SHA-256 bütövlük, çap/PDF) | `/panel/muqavileler` |
| 17 | Ödəniş sistemi (təhlükəsiz hesab, bölünmüş ödəniş, komissiya, Premium abunəlik) | `/panel/odenisler` |
| 18 | Qarşılıqlı reytinq və rəylər (kor rəy, 14 gün, cavab, şikayət, moderasiya) | `/panel/reyler`, `/panel/admin/reyler` |
| 19 | Keyfiyyətə nəzarət (yoxlama siyahısı, nümunə, qüsur dərəcəsi, düzəliş tələbi) | `/panel/sifaris/[id]`, `/panel/admin/keyfiyyet` |
| 20 | Bildirişlər və hesabatlar (platforma + SMS/WhatsApp jurnalı, aylıq hesabat, CSV/PDF) | `/panel/bildirisler`, `/panel/hesabatlar` |

---

## 5. Arxitektura

```
Next.js 15 (App Router, React 19, TypeScript, Tailwind CSS)
├── src/app/(public)/        Açıq səhifələr: landing, market, sifarişlər, xəritə, qeydiyyat, giriş
├── src/app/panel/           Rol əsaslı kabinetlər (sahibkar, sifarişçi, admin)
├── src/app/api/[...path]/   Vahid REST giriş nöqtəsi → src/server/router.ts
├── src/server/routes/       REST endpointləri (auth, catalog, finance, orders, documents, ai, admin)
├── src/lib/db.ts            PostgreSQL (pg) və ya PGlite adapteri, avtomatik quraşdırma
├── src/lib/engine/          Biznes məntiqi və alqoritmlər
│   ├── allocation.ts        Kollektiv sifariş bölgüsü (çoxmeyarlı bal + water-filling + risk)
│   ├── orders.ts            Sifarişin həyat dövrü, müqavilə imzası, ödəniş, keyfiyyət, rəylər
│   ├── analytics.ts         Maliyyə, proqnoz, qiymət, biznes əkizi, B2B, radar, resurslar, xəritə
│   └── contracts.ts         Müqavilə şablonu və SHA-256 bütövlük
├── src/lib/ai/assistant.ts  AI köməkçi: LLM rejimi və açarsız demo rejimi (Azərbaycan dili NLU)
├── src/lib/integrations/    Ödəniş, SMS, WhatsApp, e-imza, VÖEN reyestri — demo və real rejim
├── db/schema.sql            31 cədvəlli PostgreSQL sxemi
└── public/geo/az.geojson    Azərbaycanın 74 inzibati vahidi (Natural Earth, ictimai mülkiyyət)
```

REST API nümunələri: `GET /api/products`, `POST /api/orders`, `POST /api/orders/:id/plan`, `POST /api/orders/:id/allocate`, `POST /api/allocations/:id` (`accept | decline | progress | deliver | qc | alternative`), `POST /api/contracts/:id/sign`, `POST /api/ai/chat`, `POST /api/pricing`, `POST /api/twin`, `GET /api/b2b`, `GET /api/map`, `GET /api/admin/stats`.

### AI kollektiv bölgü alqoritmi

1. **Namizədlərin süzülməsi**: sahə, profil təsdiqi, minimum reytinq, əvvəl imtina etmiş icraçılar.
2. **Real boş güc**: `gündəlik güc × son tarixə qədər iş günü − digər sifarişlər üzrə qalan öhdəliklər`.
3. **Bal**: qiymət 30%, reytinq 25%, vaxtında icra 20%, məsafə 15%, boş güc 10%.
4. **Paylanma**: bal × √güc ilə mütənasib. Bir icraçıya düşən pay limitlidir (standart 40%) və hesablama water-filling üsulu ilə aparılır. Nəticə 10 vahidlik partiyalarla, ən böyük qalıq üsulu ilə yuvarlaqlaşdırılır.
5. **Risk**: payın boş gücə nisbəti (<60% aşağı, <85% orta, qalanı yüksək).
6. **Alternativ icraçı**: imtina edildikdə boş qalan həcm yalnız yeni namizədlər arasında yenidən bölünür.

---

## 6. AI və xarici inteqrasiyalar

Real API açarı tələb edən hər xidmətin **ayrıca modulu** və **işlək demo rejimi** var. Açar olmadıqda platforma tam işləyir. Bu halda xarici sistemə sorğu göndərilmir: nəticə simulyasiya olunur, interfeysdə və jurnalda “demo” kimi göstərilir.

| Xidmət | `.env` dəyişəni | Demo rejimi |
|---|---|---|
| Dil modeli (AI köməkçi, marketinq, kommersiya təklifi) | `AI_PROVIDER=anthropic` və ya `openai`, `AI_API_KEY`, `AI_MODEL` | Azərbaycan dilində qaydalar əsaslı mətn təhlili: niyyət, rəqəm (sözlə də), vahid, məhsul və kateqoriya |
| Ödəniş şlüzü (təhlükəsiz hesab) | `PAYMENT_PROVIDER`, `PAYMENT_API_KEY` | `DEMO-ESC-…` istinadı ilə simulyasiya |
| SMS | `SMS_PROVIDER`, `SMS_API_KEY` | Kod ekranda göstərilir, mesaj jurnala yazılır |
| WhatsApp Business | `WHATSAPP_API_KEY` | Mesaj jurnala yazılır |
| Elektron imza (ASAN İmza / SİMA) | `ESIGN_PROVIDER` | SMS kodu ilə sadə elektron imza |
| VÖEN reyestri | `VOEN_REGISTRY_URL` | Sintetik reyestr (test üçün `1700123452` — aktiv, `1700555552` — ləğv edilmiş) |

**Səsli giriş** brauzerin Web Speech API-si ilə işləyir (`az-AZ`). Ən yaxşı nəticə Chrome və Edge-dədir.

AI etibarlılıq prinsipləri:
- Maliyyə hesablamaları dil modeli ilə deyil, ayrıca modulda aparılır.
- AI-ın təklif etdiyi qeyd istifadəçi təsdiqləmədən yazılmır.
- Hər tövsiyədə etibarlılıq səviyyəsi və onun əsası göstərilir.
- Hər cavab üçün “faydalı / faydasız” rəyi toplanır və admin panelində izlənir.

---

## 7. Təhlükəsizlik və məxfilik

- Şifrələr `scrypt` ilə heşlənir. Sessiyalar `httpOnly` cookie və server tərəfli cədvəllə idarə olunur (HTTPS-də `COOKIE_SECURE=1`).
- Hər endpointdə rol əsaslı icazə yoxlaması var (`requireUser('admin')` və s.). Kritik əməliyyatlar audit jurnalına yazılır.
- Bütün sorğular parametrləşdirilib (SQL injection-a qarşı). Giriş məlumatları server tərəfində yoxlanılır.
- Bölgü planı serverdə yenidən hesablanır: müştəri tərəfindən göndərilən rəqəmlərə etibar edilmir.
- Kor rəy: dərc olunmamış rəyin məzmunu API səviyyəsində gizlədilir.
- Xəritədə 5-dən az sahibkarı olan göstəricilər açıq versiyada gizlədilir (k-anonimlik).
- İstifadəçi məlumatlarını JSON kimi ixrac edə bilər. Sənədlər yalnız sahibinə və adminə görünür.
- Müqavilələrin bütövlüyü SHA-256 heşi ilə yoxlanılır.

---

## 8. Testlər

```bash
npm test             # vahid testlər: mətn təhlili, bölgü alqoritmi, iş günləri, biznes əkizi (10 test)
npm run test:e2e     # uçdan-uca: işləyən serverə qarşı 52 yoxlama
```

`test:e2e` tam ssenarini avtomatik keçir: 1000 dəstin 5 icraçıya bölünməsi → qəbul → SMS imza → ödəniş → təhvil → uğursuz və uğurlu keyfiyyət yoxlaması → ödənişin köçürülməsi → kor rəylər. Bundan əlavə AI qeydi, B2B qənaəti, qiymət, əkiz, qeydiyyat, VÖEN, admin verifikasiyası, icazələr və CSV ixracı yoxlanılır. Test demo məlumatlarını dəyişir, sonra `npm run db:reset` edin.

---

## 9. Məhdudiyyətlər (prototip)

- Bütün məlumatlar sintetikdir. Xəritədəki tələbat indeksləri nümayiş üçündür, sahibkar sayları isə bazadan hesablanır.
- Ödəniş, SMS, WhatsApp, e-imza və VÖEN reyestri demo rejimdədir. Real qoşulma üçün provayder müqaviləsi və API açarları lazımdır.
- Müqavilə şablonu nümunədir və hüquqşünas tərəfindən təsdiqlənməlidir.
- Mətnlərin hamısı Azərbaycan dilindədir. İngilis və rus dilləri üçün yer saxlanılıb, tərcümə edilməyib.
- Qəbz şəklindən OCR, mobil tətbiq və hesabın avtomatik silinməsi növbəti mərhələdədir.
- Xəritə sərhədləri: Natural Earth (ictimai mülkiyyət), rayon adları azərbaycancaya uyğunlaşdırılıb.
