import Link from 'next/link';
import {
  Bot, Wallet, Calculator, Megaphone, LineChart, MessageSquare, Boxes, GraduationCap, TrendingUp, Handshake, Layers, Radar, Share2, Copy, Map,
  ArrowRight, CheckCircle2, ShieldCheck, Mic, Lock, Trash2, FileSignature, Sparkles, HelpCircle, Users, Clock,
} from 'lucide-react';
import { Button } from '@/components/ui';
import ContactForm from '@/components/ContactForm';

const AGENTS = [
  { icon: Bot, t: 'AI Biznes Mentor', d: 'Gündəlik qərarlar üçün fərdi tövsiyələr.' },
  { icon: Wallet, t: 'AI Mühasib', d: 'Gəlir, xərc, borc və qazancı danışaraq qeyd edin.' },
  { icon: Calculator, t: 'AI Qiymət analitiki', d: 'Maya dəyəri və bazara uyğun satış qiyməti.' },
  { icon: Megaphone, t: 'AI Marketoloq', d: 'Instagram, WhatsApp və elan mətnləri.' },
  { icon: LineChart, t: 'AI Bazar analitiki', d: 'Regional qiymətlər, rəqabət və mövsümilik.' },
  { icon: MessageSquare, t: 'AI Satış köməkçisi', d: 'Sifarişləri qəbul edir, müştəriyə cavab hazırlayır.' },
  { icon: Boxes, t: 'AI Anbar köməkçisi', d: 'Xammal tükənməzdən əvvəl xəbərdarlıq edir.' },
  { icon: GraduationCap, t: 'AI Təlimçi', d: 'Çatışmayan bacarıqlara uyğun mikrotəlimlər.' },
  { icon: TrendingUp, t: 'AI Proqnozlaşdırma', d: 'Keçmiş satışlara görə gələcək tələbat.' },
];

const UNIQUE = [
  { icon: Handshake, t: 'B2B Matching', d: 'Şirniyyatçı Aygün balı 25 ₼-a alır. 4 km aralıda arıçı Elvin eyni balı 19 ₼-a satır. AI onları tanış edir: ayda 120 ₼ qənaət.', href: '/qeydiyyat' },
  { icon: Layers, t: 'Kollektiv sifariş', d: 'Şirkət 1000 hədiyyə dəsti istəyir. AI sifarişi istehsal gücünə, qiymətə və reytinqə görə 5 sahibkar arasında bölür.', href: '/sifarisler' },
  { icon: Radar, t: 'Fürsət radarı', d: 'Festival, yeni restoran, otelin satınalma sorğusu — fürsət yarandıqda hazır kommersiya təklifi ilə xəbər verir.', href: '/qeydiyyat' },
  { icon: Share2, t: 'Resurs paylaşımı', d: 'Boş qalan tikiş maşını və ya soba gücü yaxınlıqdakı sahibkarın sifarişi ilə gəlirə çevrilir.', href: '/qeydiyyat' },
  { icon: Copy, t: 'Biznesin rəqəmsal əkizi', d: '“İkinci maşını alsam, nə qədər qazanaram?” Pul xərcləməzdən əvvəl 3 ssenari və özünüödəmə müddəti.', href: '/qeydiyyat' },
  { icon: Map, t: 'Tələbat xəritəsi', d: 'Hansı rayonda hansı xidmətə ehtiyac var — Məşğulluq Agentliyi üçün qərar dəstəyi.', href: '/xerite' },
];

const FAQ = [
  ['Texniki biliyim yoxdur, istifadə edə bilərəmmi?', 'Bəli. Satış və xərcləri səsli mesajla deyə bilərsiniz — hesabı AI aparır. Hər əməliyyat ən çoxu 3 addımdır.'],
  ['VÖEN-im yoxdursa?', 'Uçot, AI köməkçi və təlimlərdən VÖEN-siz istifadə edə bilərsiniz. Tender, müqavilə və ödəniş qəbulu üçün VÖEN və profil təsdiqi tələb olunur.'],
  ['Pulum necə qorunur?', 'Sifarişçinin vəsaiti təhlükəsiz hesabda saxlanılır və yalnız keyfiyyət yoxlamasından sonra icraçıya köçürülür. Kart məlumatları platformada saxlanılmır.'],
  ['Məlumatlarım kimlə paylaşılır?', 'Razılığınız olmadan heç kimlə. Bazar analitikası yalnız anonim və toplu məlumatla aparılır; 5-dən az sahibkarı olan göstəricilər gizlədilir.'],
  ['Komissiya nə qədərdir?', 'Platforma vasitəsilə alınan sifarişlərdən 3%. Əsas uçot və AI funksiyaları pulsuzdur, Premium aylıq 5,99 ₼-dır.'],
  ['AI səhv hesablasa?', 'Bütün maliyyə hesablamaları ayrıca hesablama modulu ilə aparılır, AI-ın təklif etdiyi hər qeydi siz təsdiqləyirsiniz. Tövsiyələrdə etibarlılıq səviyyəsi göstərilir.'],
];

export default function Home() {
  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(60%_60%_at_80%_10%,#E3EEFF_0%,rgba(255,255,255,0)_70%)]" />
        <div className="container-x grid lg:grid-cols-[1.05fr_1fr] gap-12 items-center pt-14 pb-28 lg:pt-20 lg:pb-32">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-white px-3 py-1 text-sm font-medium text-brand">
              <Sparkles className="h-4 w-4" /> Azərbaycan dilində AI biznes köməkçisi
            </span>
            <h1 className="mt-5 text-[34px] leading-[1.12] sm:text-5xl lg:text-[52px] font-extrabold tracking-tight text-ink">
              Biznesini sən qur, idarə etməyə <span className="text-brand">Hashtag</span> kömək etsin!
            </h1>
            <p className="mt-5 text-lg text-ink-soft leading-relaxed max-w-xl">
              Gəlir və xərclərinizi hesablayır, düzgün qiymət təklif edir, sizə yeni müştəri və tərəfdaş tapır. Danışmağınız kifayətdir.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button href="/qeydiyyat" size="lg" icon={<ArrowRight className="h-5 w-5" />}>Pulsuz başla</Button>
              <Button href="#nece-isleyir" size="lg" variant="secondary">Necə işləyir?</Button>
            </div>
            <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink-muted">
              <li className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-brand" />Qeydiyyat 2 dəqiqə</li>
              <li className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-brand" />Bank kartı tələb olunmur</li>
              <li className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-brand" />Məlumatlarınız qorunur</li>
            </ul>
          </div>
          {/* Sağ vizual: dashboard nümunəsi */}
          <div className="relative">
            <div className="card p-5 shadow-pop">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-ink-muted">Bu ay xalis qazanc</p>
                  <p className="text-3xl font-extrabold tracking-tight">930 ₼ <span className="text-sm font-semibold text-emerald-600">▲ 18%</span></p>
                </div>
                <span className="rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand">Hədəf: 82%</span>
              </div>
              <div className="mt-5 flex items-end gap-2 h-28" aria-hidden>
                {[42, 55, 48, 62, 58, 74, 66, 88].map((h, i) => (
                  <div key={i} className="flex-1 rounded-t-md bg-gradient-to-t from-brand to-brand-400" style={{ height: `${h}%`, opacity: 0.55 + i * 0.06 }} />
                ))}
              </div>
              <div className="grid grid-cols-3 gap-3 mt-5 text-center">
                {[['Satış', '1 340 ₼'], ['Xərc', '410 ₼'], ['Sifariş', '3 aktiv']].map(([a, b]) => (
                  <div key={a} className="rounded-xl bg-brand-50 py-2.5"><p className="text-xs text-ink-muted">{a}</p><p className="font-bold">{b}</p></div>
                ))}
              </div>
            </div>
            <div className="card absolute -bottom-20 -left-4 sm:-left-10 w-[300px] p-4 shadow-pop">
              <div className="flex items-center gap-2 text-sm font-semibold"><span className="grid h-7 w-7 place-items-center rounded-lg bg-brand text-white"><Bot className="h-4 w-4" /></span>Hashtag AI</div>
              <p className="text-sm text-ink-soft mt-2 leading-relaxed">Paxlavanı maya dəyərinə yaxın satırsınız. Qiyməti <b className="text-ink">2 ₼</b> artırsanız, ayda təxminən <b className="text-ink">120 ₼</b> əlavə qazanarsınız.</p>
            </div>
            <div className="card absolute -top-5 -right-2 sm:-right-6 p-3 shadow-pop flex items-center gap-2 text-sm">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-red-50 text-red-600"><Mic className="h-4 w-4" /></span>
              <span>“4 kq bal satdım, 25 manatdan”</span>
            </div>
          </div>
        </div>
      </section>

      {/* PROBLEM */}
      <section className="bg-brand-50/70 border-y border-line">
        <div className="container-x py-16">
          <p className="text-sm font-semibold text-brand uppercase tracking-wider">Problem</p>
          <h2 className="text-3xl font-bold tracking-tight mt-2 max-w-2xl">Peşə bacarığı var, amma onu davamlı gəlirə çevirmək çətindir</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-8">
            {[['Qiyməti necə təyin edim?', 'Maya dəyəri hesablanmır, məhsul zərərinə satılır.'], ['Qazancımı bilmirəm', 'Gəlir və xərclərin uçotu aparılmır.'], ['Müştəri tapa bilmirəm', 'Böyük sifarişlər üçün güc çatmır, reklam bacarığı yoxdur.'], ['Bazarı tanımıram', 'Rəqiblər, mövsüm və tələbat təhlil edilmir.']].map(([t, d]) => (
              <div key={t} className="card p-5"><p className="font-semibold">{t}</p><p className="text-sm text-ink-muted mt-1.5 leading-relaxed">{d}</p></div>
            ))}
          </div>
        </div>
      </section>

      {/* AI KÖMƏKÇİLƏR */}
      <section id="funksiyalar" className="container-x py-20 scroll-mt-20">
        <div className="text-center max-w-2xl mx-auto">
          <p className="text-sm font-semibold text-brand uppercase tracking-wider">Funksiyalar</p>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mt-2">Bir platformada 9 AI köməkçi</h2>
          <p className="text-ink-muted mt-3 text-lg">Hər biri mikro sahibkarın gündəlik qərarlarından birini asanlaşdırır.</p>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-12">
          {AGENTS.map(({ icon: I, t, d }) => (
            <div key={t} className="card p-6 hover:border-brand/40 hover:shadow-pop transition">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand"><I className="h-5 w-5" /></span>
              <p className="font-semibold mt-4">{t}</p>
              <p className="text-sm text-ink-muted mt-1 leading-relaxed">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* NECƏ İŞLƏYİR */}
      <section id="nece-isleyir" className="bg-ink text-white scroll-mt-20">
        <div className="container-x py-20">
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-center">Necə işləyir?</h2>
          <div className="grid md:grid-cols-4 gap-6 mt-12">
            {[['Qeydiyyat', 'Telefon nömrəsi, VÖEN və fəaliyyət sahəniz.'], ['6 sadə sual', 'Sahə, rayon, məhsul, avadanlıq, satış və hədəf.'], ['AI tövsiyələri', 'Qiymət, xərc, müştəri və tərəfdaş təklifləri.'], ['Gəlirin artımı', 'Böyük sifarişlər, qənaət və aydın hesabatlar.']].map(([t, d], i) => (
              <div key={t} className="relative">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand text-lg font-bold">{i + 1}</span>
                <p className="font-semibold mt-4 text-lg">{t}</p>
                <p className="text-white/70 mt-1 text-sm leading-relaxed">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* UNİKAL HƏLLƏR */}
      <section className="container-x py-20">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-brand uppercase tracking-wider">Unikal həllər</p>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mt-2">Sahibkarları bir-birinə bağlayan süni intellekt</h2>
        </div>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 mt-10">
          {UNIQUE.map(({ icon: I, t, d, href }) => (
            <Link key={t} href={href} className="card p-6 group hover:border-brand/40 hover:shadow-pop transition">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand text-white"><I className="h-5 w-5" /></span>
              <p className="font-semibold mt-4 text-lg">{t}</p>
              <p className="text-sm text-ink-muted mt-1.5 leading-relaxed">{d}</p>
              <span className="inline-flex items-center gap-1 text-sm font-semibold text-brand mt-4 group-hover:gap-2 transition-all">Ətraflı <ArrowRight className="h-4 w-4" /></span>
            </Link>
          ))}
        </div>
      </section>

      {/* İSTİFADƏÇİ HEKAYƏSİ */}
      <section className="container-x">
        <div className="card p-8 lg:p-10 grid lg:grid-cols-2 gap-8 bg-gradient-to-br from-white to-brand-50">
          <div>
            <p className="text-sm font-semibold text-brand uppercase tracking-wider">İstifadəçi ssenarisi</p>
            <h3 className="text-2xl font-bold mt-2">1 sifariş — 5 sahibkar — 1000 dəst</h3>
            <p className="text-ink-soft mt-3 leading-relaxed">Şirkət Yeni il üçün 1000 hədiyyəlik şirniyyat dəsti istəyir. Heç bir mikro sahibkar bunu təkbaşına çatdıra bilmir. Hashtag AI sifarişi Şəki, Qəbələ, İsmayıllı və Bakıdakı 5 şirniyyatçı arasında onların boş gücünə, qiymətinə və reytinqinə görə bölür. Elektron müqavilə bağlanır, ödəniş keyfiyyət yoxlamasına qədər təhlükəsiz hesabda saxlanılır.</p>
            <Button href="/giris" className="mt-6" icon={<ArrowRight className="h-4 w-4" />}>Demo hesabla sınayın</Button>
          </div>
          <div className="grid gap-2 self-center">
            {[['Ülviyyə R.', 'Bakı', 290], ['Gülnar Ə.', 'Qəbələ', 240], ['Nərmin K.', 'İsmayıllı', 180], ['Səbinə Q.', 'Şəki', 160], ['Aygün M.', 'Şəki', 130]].map(([n, r, q]) => (
              <div key={n as string} className="flex items-center gap-3 rounded-xl bg-white border border-line px-4 py-3">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-50 text-brand font-bold text-sm">{(n as string)[0]}</span>
                <div className="flex-1"><p className="font-semibold text-sm">{n}</p><p className="text-xs text-ink-muted">{r}</p></div>
                <div className="w-32 h-2 rounded-full bg-brand-50"><div className="h-full rounded-full bg-brand" style={{ width: `${(Number(q) / 290) * 100}%` }} /></div>
                <span className="w-16 text-right font-semibold tabular-nums text-sm">{q} dəst</span>
              </div>
            ))}
            <p className="text-xs text-ink-muted mt-1">Nümunə bölgü; real bölgü sifariş zamanı canlı hesablanır.</p>
          </div>
        </div>
      </section>

      {/* QİYMƏTLƏR */}
      <section id="qiymetler" className="container-x py-20 scroll-mt-20">
        <div className="text-center max-w-2xl mx-auto">
          <p className="text-sm font-semibold text-brand uppercase tracking-wider">Qiymətlər</p>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mt-2">Sadə və şəffaf</h2>
        </div>
        <div className="grid md:grid-cols-3 gap-5 mt-12 max-w-5xl mx-auto">
          {[
            { n: 'Pulsuz', p: '0 ₼', s: 'həmişə', f: ['Gəlir-xərc uçotu', 'Ayda 30 AI sorğusu', 'Hashtag Market profili', 'Tenderlərdə iştirak'], cta: 'Pulsuz başla', primary: false },
            { n: 'Premium', p: '5,99 ₼', s: 'aylıq', f: ['Limitsiz AI köməkçi', 'Biznes əkizi və proqnoz', 'B2B Matching və Fürsət radarı', 'PDF/Excel hesabatlar'], cta: 'Premium-a keç', primary: true },
            { n: 'Qurumlar', p: 'Fərdi', s: 'lisenziya', f: ['Benefisiarlar üçün toplu hesab', 'Regional tələbat xəritəsi', 'Analitik hesabatlar', 'Sponsorluq (KSM) modeli'], cta: 'Bizimlə əlaqə', primary: false },
          ].map((p) => (
            <div key={p.n} className={p.primary ? 'rounded-2xl p-7 bg-brand text-white shadow-pop relative' : 'card p-7'}>
              {p.primary && <span className="absolute -top-3 left-7 rounded-full bg-white text-brand text-xs font-bold px-3 py-1 border border-brand-200">Ən populyar</span>}
              <p className="font-semibold text-lg">{p.n}</p>
              <p className="mt-3"><span className="text-4xl font-extrabold tracking-tight">{p.p}</span> <span className={p.primary ? 'text-white/70' : 'text-ink-muted'}>/ {p.s}</span></p>
              <ul className="mt-6 space-y-2.5 text-sm">
                {p.f.map((f) => <li key={f} className="flex gap-2"><CheckCircle2 className={p.primary ? 'h-5 w-5 text-white' : 'h-5 w-5 text-brand'} />{f}</li>)}
              </ul>
              <Button href={p.n === 'Qurumlar' ? '#elaqe' : '/qeydiyyat'} variant={p.primary ? 'secondary' : 'primary'} className="w-full mt-7">{p.cta}</Button>
            </div>
          ))}
        </div>
        <p className="text-center text-sm text-ink-muted mt-6">Platforma vasitəsilə alınan sifarişlərdən 3% xidmət haqqı tutulur.</p>
      </section>

      {/* ETİMAD */}
      <section className="bg-brand-50/70 border-y border-line">
        <div className="container-x py-14 grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[[Lock, 'Şifrələnmiş məlumatlar', 'Şəxsi və maliyyə məlumatları qorunur.'], [ShieldCheck, 'Təhlükəsiz ödəniş', 'Vəsait iş qəbul olunana qədər saxlanılır.'], [FileSignature, 'Elektron müqavilə', 'SMS kodu və ya ASAN İmza ilə.'], [Trash2, 'Məlumat sizindir', 'İstənilən vaxt ixrac edin və ya silin.']].map(([I, t, d]: any) => (
            <div key={t} className="flex gap-3"><I className="h-6 w-6 text-brand shrink-0" /><div><p className="font-semibold">{t}</p><p className="text-sm text-ink-muted mt-0.5">{d}</p></div></div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section className="container-x py-20 grid lg:grid-cols-[1fr_1.4fr] gap-10">
        <div>
          <p className="text-sm font-semibold text-brand uppercase tracking-wider">Suallar</p>
          <h2 className="text-3xl font-bold tracking-tight mt-2">Tez-tez verilən suallar</h2>
          <p className="text-ink-muted mt-3">Cavab tapmadınız? Aşağıdakı formadan yazın — 1 iş günü ərzində cavab veririk.</p>
        </div>
        <div className="space-y-3">
          {FAQ.map(([q, a]) => (
            <details key={q} className="card p-5 group">
              <summary className="font-semibold cursor-pointer list-none flex justify-between items-center gap-3">{q}<HelpCircle className="h-5 w-5 text-brand shrink-0 group-open:rotate-12 transition" /></summary>
              <p className="text-ink-soft mt-3 leading-relaxed text-[15px]">{a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* ƏLAQƏ */}
      <section id="elaqe" className="container-x scroll-mt-20">
        <div className="card p-6 sm:p-10 grid lg:grid-cols-2 gap-10">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">Bizimlə əlaqə</h2>
            <p className="text-ink-muted mt-2">Sahibkar, sifarişçi və ya dövlət qurumusunuz — sorğunuzu göndərin.</p>
            <ul className="mt-8 space-y-4 text-[15px]">
              <li className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand"><Users className="h-5 w-5" /></span>info@hashtag.az</li>
              <li className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand"><MessageSquare className="h-5 w-5" /></span>WhatsApp: +994 50 000 00 00</li>
              <li className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand"><Clock className="h-5 w-5" /></span>Bazar ertəsi – Cümə, 09:00–18:00</li>
            </ul>
          </div>
          <ContactForm />
        </div>
      </section>
    </>
  );
}
