'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Store, Building2, Briefcase, Truck, CheckCircle2, ShieldCheck, Upload, Plus, Trash2, ArrowLeft, ArrowRight, Search, FileText } from 'lucide-react';
import { api, useApi, fileToBase64 } from '@/components/api';
import { Button, Callout, Field, Input, Select, cx, Badge } from '@/components/ui';

const TYPES = [
  { v: 'individual', t: 'Fərdi sahibkar / özünüməşğul', d: 'Dərzi, arıçı, şirniyyatçı, usta…', icon: Store },
  { v: 'legal', t: 'Hüquqi şəxs', d: 'MMC, kooperativ və digər təşkilatlar', icon: Building2 },
  { v: 'customer', t: 'Sifarişçi', d: 'Şirkət, otel, restoran, tədbir təşkilatçısı', icon: Briefcase },
  { v: 'supplier', t: 'Təchizatçı', d: 'Xammal və qablaşdırma satıcısı', icon: Truck },
];
const STEPS = ['Hesab növü', 'Telefon və giriş', 'Rəsmi məlumatlar', 'Fəaliyyət', 'Biznes sualları', 'Sənədlər'];
const DRAFT_KEY = 'hs_register_draft';

type Product = { name: string; unit: string; price: string; monthly_capacity: string };

export default function RegisterPage() {
  const router = useRouter();
  const { data: meta } = useApi<any>('/meta');
  const [step, setStep] = useState(0);
  const [f, setF] = useState<any>({ account_type: '', phone: '+994', email: '', password: '', full_name: '', voen: '', vat_payer: false, legal_form: '', legal_address: '', signatory: '', iban: '', region_id: '', sector: '', address: '', equipment: '', capacity_daily: '', monthly_sales: '', monthly_target: '', is_self_employed: true, beneficiary_no: '', consent: false });
  const [products, setProducts] = useState<Product[]>([{ name: '', unit: 'ədəd', price: '', monthly_capacity: '' }]);
  const [otp, setOtp] = useState({ sent: false, code: '', demo: '', verified: false, loading: false });
  const [voen, setVoen] = useState<any>(null);
  const [docs, setDocs] = useState<{ filename: string; mime: string; data: string; kind: string }[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const set = (k: string, v: unknown) => setF((x: any) => ({ ...x, [k]: v }));
  const isEnt = f.account_type && f.account_type !== 'customer';

  // Qaralama yerli yaddaşda saxlanılır (şifrə istisna)
  useEffect(() => {
    try {
      const d = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null');
      if (d?.f) {
        setF((x: any) => ({ ...x, ...d.f, password: '' }));
        if (d.products) setProducts(d.products);
        if (typeof d.step === 'number') setStep(Math.min(d.step, 1));
      }
    } catch {}
  }, []);
  useEffect(() => {
    try {
      const { password, ...rest } = f;
      void password;
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ f: rest, products, step }));
    } catch {}
  }, [f, products, step]);

  const sendOtp = async () => {
    setErr(null);
    setOtp((o) => ({ ...o, loading: true }));
    try {
      const r = await api('/auth/otp', { body: { phone: f.phone } });
      setOtp((o) => ({ ...o, sent: true, demo: r.demo_code ?? '', loading: false }));
    } catch (e: any) {
      setErr(e.message);
      setOtp((o) => ({ ...o, loading: false }));
    }
  };
  const verifyOtp = async () => {
    setErr(null);
    try {
      await api('/auth/otp/verify', { body: { phone: f.phone, code: otp.code } });
      setOtp((o) => ({ ...o, verified: true }));
    } catch (e: any) {
      setErr(e.message);
    }
  };
  const checkVoen = async () => {
    setErr(null);
    try {
      const r = await api('/voen/check', { body: { voen: f.voen } });
      setVoen(r);
      if (r.found && r.name && !f.full_name) set('full_name', r.name);
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const validate = (): string | null => {
    if (step === 0 && !f.account_type) return 'Hesab növünü seçin';
    if (step === 1) {
      if (!otp.verified) return 'Telefon nömrəsini SMS kodu ilə təsdiqləyin';
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email)) return 'E-poçt ünvanı düzgün deyil';
      if (f.password.length < 8) return 'Şifrə ən azı 8 simvol olmalıdır';
    }
    if (step === 2) {
      if (f.full_name.trim().length < 3) return f.account_type === 'individual' ? 'Ad və soyadı daxil edin' : 'Şirkətin adını daxil edin';
      if (f.account_type !== 'individual' && !f.voen) return 'VÖEN məcburidir';
      if (f.voen && !/^\d{10}$/.test(f.voen)) return 'VÖEN 10 rəqəmdən ibarət olmalıdır';
      if (f.voen && voen && !voen.valid) return voen.message;
    }
    if (step === 3) {
      if (!f.region_id) return 'Rayonu seçin';
      if (isEnt && !f.sector) return 'Fəaliyyət sahəsini seçin';
    }
    if (step === 5 && !f.consent) return 'Məxfilik siyasəti və istifadə şərtləri ilə razılaşın';
    return null;
  };
  const next = () => {
    const v = validate();
    if (v) return setErr(v);
    setErr(null);
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  const submit = async () => {
    const v = validate();
    if (v) return setErr(v);
    setErr(null);
    setLoading(true);
    try {
      await api('/auth/register', {
        body: { ...f, otp: otp.code, region_id: Number(f.region_id), capacity_daily: Number(f.capacity_daily) || 0, monthly_sales: Number(f.monthly_sales) || 0, monthly_target: Number(f.monthly_target) || 0, products: isEnt ? products.filter((p) => p.name && p.price) : [], documents: docs },
      });
      localStorage.removeItem(DRAFT_KEY);
      router.push('/panel');
      router.refresh();
    } catch (e: any) {
      setErr(e.message);
      setLoading(false);
    }
  };

  const onFiles = async (files: FileList | null) => {
    if (!files) return;
    for (const file of Array.from(files)) {
      if (file.size > 10 * 1024 * 1024) {
        setErr(`${file.name}: fayl 10 MB-dan böyükdür`);
        continue;
      }
      if (!/^(application\/pdf|image\/(png|jpeg))$/.test(file.type)) {
        setErr(`${file.name}: yalnız PDF, PNG və JPG`);
        continue;
      }
      const data = await fileToBase64(file);
      setDocs((d) => [...d, { filename: file.name, mime: file.type, data, kind: 'voen' }]);
    }
  };

  const sectors = meta?.sectors ?? [];
  const regions = useMemo(() => meta?.regions ?? [], [meta]);

  return (
    <div className="container-x py-10 max-w-3xl">
      <h1 className="text-3xl font-bold tracking-tight">Qeydiyyat</h1>
      <p className="text-ink-muted mt-1">Hesabınız var? <Link href="/giris" className="link">Daxil olun</Link>. Məlumatlarınız avtomatik yadda saxlanılır — istənilən vaxt qayıdıb davam edə bilərsiniz.</p>

      <div className="mt-6">
        <div className="flex justify-between text-sm font-medium mb-2"><span>{STEPS[step]}</span><span className="text-ink-muted">{step + 1}/{STEPS.length}</span></div>
        <div className="flex gap-1.5">{STEPS.map((_, i) => <div key={i} className={cx('h-1.5 flex-1 rounded-full', i <= step ? 'bg-brand' : 'bg-brand-100')} />)}</div>
      </div>

      <div className="card p-6 sm:p-8 mt-6">
        {step === 0 && (
          <div className="grid sm:grid-cols-2 gap-3">
            {TYPES.map(({ v, t, d, icon: I }) => (
              <button key={v} type="button" onClick={() => set('account_type', v)} className={cx('rounded-2xl border-2 p-5 text-left transition', f.account_type === v ? 'border-brand bg-brand-50' : 'border-line hover:border-brand/40')}>
                <I className="h-6 w-6 text-brand" />
                <p className="font-semibold mt-3">{t}</p>
                <p className="text-sm text-ink-muted mt-0.5">{d}</p>
              </button>
            ))}
          </div>
        )}

        {step === 1 && (
          <div className="grid gap-4">
            <Field label="Mobil nömrə" hint="SMS kodu ilə təsdiqlənəcək">
              <div className="flex gap-2">
                <Input value={f.phone} onChange={(e) => { set('phone', e.target.value.replace(/[^\d+]/g, '')); setOtp({ sent: false, code: '', demo: '', verified: false, loading: false }); }} placeholder="+994501234567" inputMode="tel" disabled={otp.verified} />
                <Button type="button" variant="secondary" onClick={sendOtp} loading={otp.loading} disabled={otp.verified}>{otp.sent ? 'Yenidən göndər' : 'Kod göndər'}</Button>
              </div>
            </Field>
            {otp.sent && !otp.verified && (
              <Field label="SMS kodu">
                <div className="flex gap-2">
                  <Input value={otp.code} onChange={(e) => setOtp((o) => ({ ...o, code: e.target.value.replace(/\D/g, '').slice(0, 6) }))} placeholder="6 rəqəm" inputMode="numeric" />
                  <Button type="button" onClick={verifyOtp}>Təsdiqlə</Button>
                </div>
                {otp.demo && <span className="hint block">Demo SMS rejimi: kodunuz <b className="text-brand">{otp.demo}</b></span>}
              </Field>
            )}
            {otp.verified && <Callout tone="green">Telefon nömrəsi təsdiqləndi.</Callout>}
            <Field label="E-poçt"><Input type="email" value={f.email} onChange={(e) => set('email', e.target.value)} autoComplete="email" /></Field>
            <Field label="Şifrə" hint="Ən azı 8 simvol"><Input type="password" value={f.password} onChange={(e) => set('password', e.target.value)} autoComplete="new-password" /></Field>
          </div>
        )}

        {step === 2 && (
          <div className="grid gap-4">
            <Field label={`VÖEN${f.account_type === 'individual' ? ' (varsa)' : ''}`} hint="Demo reyestrdə yoxlamaq üçün: 1700123452 (aktiv) və ya 1700555552 (ləğv edilmiş)">
              <div className="flex gap-2">
                <Input value={f.voen} onChange={(e) => { set('voen', e.target.value.replace(/\D/g, '').slice(0, 10)); setVoen(null); }} inputMode="numeric" placeholder="10 rəqəm" />
                <Button type="button" variant="secondary" onClick={checkVoen} disabled={f.voen.length !== 10} icon={<Search className="h-4 w-4" />}>Yoxla</Button>
              </div>
            </Field>
            {voen && (
              <Callout tone={voen.valid ? (voen.found ? 'green' : 'blue') : 'red'} title={voen.message}>
                {voen.name && <>Reyestrdəki ad: <b>{voen.name}</b>{voen.taxpayer_type ? ` · ${voen.taxpayer_type}` : ''}. </>}
                <span className="text-xs">Mənbə: {voen.mode === 'demo' ? 'demo reyestr (sintetik)' : 'reyestr API'}</span>
              </Callout>
            )}
            <Field label={f.account_type === 'individual' ? 'Ad, soyad, ata adı' : 'Şirkətin tam rəsmi adı'}><Input value={f.full_name} onChange={(e) => set('full_name', e.target.value)} /></Field>
            {f.account_type !== 'individual' && (
              <div className="grid sm:grid-cols-2 gap-4">
                <Field label="Təşkilati-hüquqi forma"><Select value={f.legal_form} onChange={(e) => set('legal_form', e.target.value)}><option value="">Seçin</option>{['MMC', 'ASC', 'QSC', 'Kooperativ', 'Fərdi sahibkar'].map((x) => <option key={x}>{x}</option>)}</Select></Field>
                <Field label="Səlahiyyətli şəxs və vəzifəsi"><Input value={f.signatory} onChange={(e) => set('signatory', e.target.value)} placeholder="Məs., Direktor Elçin Həsənov" /></Field>
              </div>
            )}
            <Field label="Hüquqi ünvan"><Input value={f.legal_address} onChange={(e) => set('legal_address', e.target.value)} /></Field>
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Bank hesabı (IBAN)" hint="Ödəniş qəbulu üçün; şifrələnmiş saxlanılır"><Input value={f.iban} onChange={(e) => set('iban', e.target.value.toUpperCase())} placeholder="AZ00XXXX0000000000000000" /></Field>
              <label className="flex items-center gap-3 rounded-xl border border-line px-4 h-11 self-end cursor-pointer"><input type="checkbox" checked={f.vat_payer} onChange={(e) => set('vat_payer', e.target.checked)} className="h-4 w-4 accent-brand" />ƏDV ödəyicisiyəm</label>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="grid gap-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Şəhər / rayon"><Select value={f.region_id} onChange={(e) => set('region_id', e.target.value)}><option value="">Seçin</option>{regions.map((r: any) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select></Field>
              {isEnt && <Field label="Fəaliyyət sahəsi"><Select value={f.sector} onChange={(e) => set('sector', e.target.value)}><option value="">Seçin</option>{sectors.map((s: any) => <option key={s.key} value={s.key}>{s.name}</option>)}</Select></Field>}
            </div>
            <Field label="Faktiki fəaliyyət ünvanı" hint="Məsafə və çatdırılma hesablamaları üçün rayonun mərkəzi əsas götürülür"><Input value={f.address} onChange={(e) => set('address', e.target.value)} /></Field>
            {isEnt && (
              <>
                <div className="grid sm:grid-cols-2 gap-4">
                  <Field label="Avadanlıqlar"><Input value={f.equipment} onChange={(e) => set('equipment', e.target.value)} placeholder="Məs., 2 tikiş maşını, overlok" /></Field>
                  <Field label="Gündəlik istehsal gücü" hint="Bir gündə hazırlaya biləcəyiniz maksimum həcm"><Input type="number" min={0} value={f.capacity_daily} onChange={(e) => set('capacity_daily', e.target.value)} /></Field>
                </div>
                <div>
                  <p className="label">Məhsul və xidmətləriniz</p>
                  <div className="grid gap-2">
                    {products.map((p, i) => (
                      <div key={i} className="grid grid-cols-[1fr_90px_90px_100px_auto] gap-2 items-center">
                        <Input placeholder="Ad (məs., Şəki paxlavası)" value={p.name} onChange={(e) => setProducts(products.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                        <Select value={p.unit} onChange={(e) => setProducts(products.map((x, j) => (j === i ? { ...x, unit: e.target.value } : x)))}>{['ədəd', 'kq', 'dəst', 'litr', 'metr', 'saat', 'xidmət'].map((u) => <option key={u}>{u}</option>)}</Select>
                        <Input placeholder="Qiymət ₼" type="number" min={0} step="0.01" value={p.price} onChange={(e) => setProducts(products.map((x, j) => (j === i ? { ...x, price: e.target.value } : x)))} />
                        <Input placeholder="Aylıq güc" type="number" min={0} value={p.monthly_capacity} onChange={(e) => setProducts(products.map((x, j) => (j === i ? { ...x, monthly_capacity: e.target.value } : x)))} />
                        <button type="button" onClick={() => setProducts(products.filter((_, j) => j !== i))} className="p-2 text-ink-muted hover:text-red-600" aria-label="Sil"><Trash2 className="h-4 w-4" /></button>
                      </div>
                    ))}
                  </div>
                  <Button type="button" size="sm" variant="ghost" className="mt-2" icon={<Plus className="h-4 w-4" />} onClick={() => setProducts([...products, { name: '', unit: 'ədəd', price: '', monthly_capacity: '' }])}>Məhsul əlavə et</Button>
                </div>
              </>
            )}
          </div>
        )}

        {step === 4 && (
          <div className="grid gap-4">
            <p className="text-sm text-ink-muted">Bu suallar AI köməkçinin tövsiyələrini sizə uyğunlaşdırmaq üçündür.</p>
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Hazırda aylıq satışınız (₼)"><Input type="number" min={0} value={f.monthly_sales} onChange={(e) => set('monthly_sales', e.target.value)} /></Field>
              <Field label="Aylıq gəlir hədəfiniz (₼)"><Input type="number" min={0} value={f.monthly_target} onChange={(e) => set('monthly_target', e.target.value)} /></Field>
            </div>
            {isEnt && (
              <>
                <label className="flex items-center gap-3 rounded-xl border border-line px-4 py-3 cursor-pointer"><input type="checkbox" checked={f.is_self_employed} onChange={(e) => set('is_self_employed', e.target.checked)} className="h-4 w-4 accent-brand" />Özünüməşğulluq proqramının iştirakçısıyam</label>
                {f.is_self_employed && <Field label="Benefisiar nömrəsi (varsa)"><Input value={f.beneficiary_no} onChange={(e) => set('beneficiary_no', e.target.value)} /></Field>}
              </>
            )}
          </div>
        )}

        {step === 5 && (
          <div className="grid gap-4">
            <p className="text-sm text-ink-muted">VÖEN şəhadətnaməsi və ya dövlət qeydiyyatı çıxarışını yükləyin (PDF/JPG/PNG, 10 MB-a qədər). Sənədsiz də davam edə bilərsiniz — sonra profil bölməsindən əlavə etmək mümkündür.</p>
            <label className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-brand-200 bg-brand-50/50 p-8 cursor-pointer hover:border-brand">
              <Upload className="h-7 w-7 text-brand" />
              <span className="font-medium">Fayl seçin</span>
              <input type="file" accept=".pdf,.png,.jpg,.jpeg" multiple className="hidden" onChange={(e) => onFiles(e.target.files)} />
            </label>
            {docs.map((d, i) => (
              <div key={i} className="flex items-center gap-3 rounded-xl border border-line px-4 py-2.5 text-sm"><FileText className="h-4 w-4 text-brand" /><span className="flex-1 truncate">{d.filename}</span><button onClick={() => setDocs(docs.filter((_, j) => j !== i))} className="text-ink-muted hover:text-red-600" aria-label="Sil"><Trash2 className="h-4 w-4" /></button></div>
            ))}
            <div className="rounded-xl bg-brand-50 p-4 text-sm">
              <p className="font-semibold mb-1 flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-brand" />Yoxlama prosesi</p>
              Profiliniz moderator tərəfindən yoxlanılacaq: <Badge tone="gray">Yoxlanılmayıb</Badge> → <Badge tone="amber">Yoxlanılır</Badge> → <Badge tone="blue">Təsdiqlənib</Badge>. Uçot və AI köməkçi dərhal açıqdır; tender və ödəniş qəbulu təsdiqdən sonra.
            </div>
            <label className="flex items-start gap-3 text-sm cursor-pointer"><input type="checkbox" checked={f.consent} onChange={(e) => set('consent', e.target.checked)} className="h-4 w-4 mt-0.5 accent-brand" />Məxfilik siyasəti və istifadə şərtləri ilə tanış oldum. Məlumatlarımın “Fərdi məlumatlar haqqında” Qanuna uyğun emalına razıyam.</label>
          </div>
        )}

        {err && <p className="text-sm text-red-600 mt-5" role="alert">{err}</p>}
        <div className="flex justify-between mt-8">
          <Button type="button" variant="ghost" onClick={() => { setErr(null); setStep((s) => Math.max(0, s - 1)); }} disabled={step === 0} icon={<ArrowLeft className="h-4 w-4" />}>Geri</Button>
          {step < STEPS.length - 1 ? (
            <Button type="button" onClick={next}>Davam et <ArrowRight className="h-4 w-4" /></Button>
          ) : (
            <Button type="button" onClick={submit} loading={loading} icon={<CheckCircle2 className="h-4 w-4" />}>Qeydiyyatı tamamla</Button>
          )}
        </div>
      </div>
    </div>
  );
}
