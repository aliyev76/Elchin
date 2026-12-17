import crypto from 'crypto';
import { q, one } from '../db';

// ============================================================================
// Xarici xidmətlərin inteqrasiya modulları.
// Hər modulun "demo" rejimi var: real API açarı olmadıqda platforma tam işləyir,
// lakin xarici sistemə sorğu göndərilmir — nəticə simulyasiya olunur və jurnalda "demo" kimi qeyd edilir.
// Real provayder qoşmaq üçün .env faylında müvafiq dəyişənləri doldurun və aşağıdakı "real" funksiyaları tamamlayın.
// ============================================================================

export const integrationStatus = () => ({
  ai: process.env.AI_API_KEY && process.env.AI_PROVIDER && process.env.AI_PROVIDER !== 'demo' ? process.env.AI_PROVIDER : 'demo',
  payments: process.env.PAYMENT_API_KEY && process.env.PAYMENT_PROVIDER !== 'demo' ? process.env.PAYMENT_PROVIDER : 'demo',
  sms: process.env.SMS_API_KEY ? process.env.SMS_PROVIDER || 'sms' : 'demo',
  whatsapp: process.env.WHATSAPP_API_KEY ? 'whatsapp-business' : 'demo',
  esign: process.env.ESIGN_PROVIDER && process.env.ESIGN_PROVIDER !== 'demo' ? process.env.ESIGN_PROVIDER : 'demo',
  voen: process.env.VOEN_REGISTRY_URL ? 'registry-api' : 'demo',
});

export const isDemo = (k: keyof ReturnType<typeof integrationStatus>) => integrationStatus()[k] === 'demo';

// ---------------------------------------------------------------- Mesajlaşma
export async function sendMessage(channel: 'sms' | 'whatsapp' | 'email', userId: number | null, target: string | null, text: string) {
  const status = integrationStatus();
  const provider = channel === 'email' ? 'demo' : status[channel];
  if (provider !== 'demo') {
    // Real provayder: məsələn, SMS şlüzünün REST API-si və ya WhatsApp Business Cloud API.
    // await fetch(process.env.SMS_API_URL!, { method: 'POST', headers: { Authorization: `Bearer ${process.env.SMS_API_KEY}` }, body: JSON.stringify({ to: target, text }) });
  }
  await q('INSERT INTO message_log(user_id,channel,target,body,provider,status) VALUES ($1,$2,$3,$4,$5,$6)', [userId, channel, target, text, provider, provider === 'demo' ? 'simulated' : 'sent']);
  return { provider, simulated: provider === 'demo' };
}

// ---------------------------------------------------------------- VÖEN yoxlaması
export type VoenResult = { valid: boolean; found: boolean; name?: string; taxpayer_type?: string; status?: string; registered_at?: string; message: string; mode: string };

export async function checkVoen(voen: string): Promise<VoenResult> {
  const v = voen.replace(/\s/g, '');
  const mode = integrationStatus().voen;
  if (!/^\d{10}$/.test(v)) return { valid: false, found: false, message: 'VÖEN 10 rəqəmdən ibarət olmalıdır', mode };
  if (mode !== 'demo') {
    const r = await fetch(`${process.env.VOEN_REGISTRY_URL}?voen=${v}`).then((x) => x.json()).catch(() => null);
    if (r?.name) return { valid: true, found: true, name: r.name, taxpayer_type: r.type, status: r.status, message: 'Reyestrdə tapıldı', mode };
  }
  const row = await one<any>('SELECT * FROM voen_registry WHERE voen=$1', [v]);
  const taken = await one('SELECT id FROM users WHERE voen=$1', [v]);
  if (taken) return { valid: false, found: true, name: row?.name, message: 'Bu VÖEN ilə artıq hesab mövcuddur', mode };
  if (!row) return { valid: true, found: false, message: 'Reyestrdə tapılmadı. Sənəd yükləməklə profil manual yoxlamaya göndəriləcək.', mode };
  if (row.status !== 'active') return { valid: false, found: true, name: row.name, status: row.status, message: 'Bu VÖEN aktiv deyil', mode };
  return { valid: true, found: true, name: row.name, taxpayer_type: row.taxpayer_type, status: row.status, registered_at: row.registered_at, message: 'Reyestrdə tapıldı və aktivdir', mode };
}

// ---------------------------------------------------------------- Ödəniş (təhlükəsiz hesab)
export const payments = {
  async hold(amount: number, ref: string) {
    if (!isDemo('payments')) {
      // Real ödəniş şlüzü: ödəniş sessiyası yaradılır, istifadəçi bankın 3-D Secure səhifəsinə yönləndirilir.
      throw new Error('Real ödəniş provayderi konfiqurasiya olunmayıb');
    }
    return { provider: 'demo', ref: `DEMO-ESC-${ref}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`, status: 'held' as const, amount };
  },
  async release(ref: string) {
    return { provider: 'demo', ref, status: 'released' as const };
  },
  async refund(ref: string) {
    return { provider: 'demo', ref, status: 'refunded' as const };
  },
  async charge(amount: number, purpose: string) {
    return { provider: 'demo', ref: `DEMO-SUB-${crypto.randomBytes(3).toString('hex').toUpperCase()}`, status: 'paid' as const, amount, purpose };
  },
};

// ---------------------------------------------------------------- Elektron imza
// Demo: SMS kodu ilə sadə elektron imza. Real: ASAN İmza / SİMA İmza provayderinin API-si.
export const esign = {
  mode: () => integrationStatus().esign,
};
