'use client';
import { Handshake, MapPin, TrendingDown, ShoppingCart, Check, X, Phone, Sparkles } from 'lucide-react';
import { api, useApi } from '@/components/api';
import { Badge, Button, Card, Empty, PageHeader, Spinner, Stars, useToast } from '@/components/ui';
import { fmtAZN } from '@/lib/constants';

export default function B2BPage() {
  const toast = useToast();
  const { data, loading, reload } = useApi<any>('/b2b');
  const { data: me } = useApi<any>('/auth/me');
  const connect = async (body: any) => {
    try { await api('/b2b', { body }); toast('Əlaqə sorğusu göndərildi (WhatsApp bildirişi ilə)'); reload(); } catch (e: any) { toast(e.message, 'error'); }
  };
  const respond = async (id: number, accept: boolean) => { await api(`/b2b/${id}`, { method: 'PATCH', body: { accept } }); toast(accept ? 'Tərəfdaşlıq qəbul edildi' : 'Rədd edildi'); reload(); };
  if (loading || !data) return <Spinner />;
  const totalSaving = data.suppliers.reduce((s: number, x: any) => s + Math.max(0, x.saving), 0);
  const incoming = data.connections.filter((c: any) => c.to_user === me?.user?.id && c.status === 'requested');
  return (
    <div className="space-y-6">
      <PageHeader title="AI B2B Matching" subtitle="Süni intellekt fəaliyyətinizi, qiymətləri və coğrafi yaxınlığı təhlil edib sizi sərfəli təchizatçı və alıcılarla tanış edir" icon={<Handshake className="h-5 w-5" />} />
      {totalSaving > 0 && (
        <div className="card p-6 bg-gradient-to-r from-brand to-brand-700 text-white border-0 flex flex-col sm:flex-row sm:items-center gap-4">
          <Sparkles className="h-8 w-8" />
          <div className="flex-1"><p className="text-white/80 text-sm">Təchizatçını dəyişməklə potensial aylıq qənaət</p><p className="text-3xl font-extrabold">{fmtAZN(totalSaving)}</p></div>
          <p className="text-sm text-white/80 max-w-sm">Son 90 gündəki xərc qeydləriniz platformadakı qiymətlərlə müqayisə edildi.</p>
        </div>
      )}
      {incoming.length > 0 && (
        <Card title="Gələn tərəfdaşlıq sorğuları">
          {incoming.map((c: any) => (
            <div key={c.id} className="flex flex-wrap items-center gap-3 py-2.5 border-b border-line last:border-0">
              <span className="flex-1 text-sm"><b>{c.from_name}</b> — {c.kind === 'buyer' ? 'sizə təchizat təklif edir' : 'sizdən almaq istəyir'}: {c.item_key}</span>
              <Button size="sm" icon={<Check className="h-4 w-4" />} onClick={() => respond(c.id, true)}>Qəbul et</Button>
              <Button size="sm" variant="ghost" icon={<X className="h-4 w-4" />} onClick={() => respond(c.id, false)}>Rədd et</Button>
            </div>
          ))}
        </Card>
      )}
      <Card title="Daha sərfəli təchizatçılar" subtitle="Aldığınız xammal üçün yaxınlıqdakı ucuz təkliflər" action={<TrendingDown className="h-5 w-5 text-brand" />}>
        {!data.suppliers.length ? <Empty icon={<Handshake />} title="Hələlik daha sərfəli təklif tapılmadı" text="Xərcləri məhsul adı və miqdarla qeyd etdikcə AI müqayisə aparacaq." /> : (
          <div className="grid xl:grid-cols-2 gap-4">
            {data.suppliers.map((s: any, i: number) => (
              <div key={i} className="rounded-2xl border border-line p-5">
                <div className="flex items-start gap-3">
                  <span className="grid h-11 w-11 place-items-center rounded-full bg-brand-50 text-brand font-bold">{s.full_name[0]}</span>
                  <div className="flex-1"><p className="font-semibold">{s.full_name}</p><p className="text-sm text-ink-muted flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{s.region} · {s.dist} km · <Stars value={Number(s.rating_avg)} size={13} /></p></div>
                  <Badge tone="green">−{fmtAZN(s.saving)}/ay</Badge>
                </div>
                <p className="text-sm text-ink-soft mt-3 leading-relaxed">{s.message}</p>
                <div className="grid grid-cols-3 gap-2 mt-3 text-center text-sm">
                  <div className="rounded-lg bg-brand-50 p-2"><p className="text-xs text-ink-muted">İndiki qiymət</p><b>{fmtAZN(s.my_price, 2)}</b></div>
                  <div className="rounded-lg bg-brand-50 p-2"><p className="text-xs text-ink-muted">Təklif</p><b className="text-emerald-700">{fmtAZN(s.price, 2)}</b></div>
                  <div className="rounded-lg bg-brand-50 p-2"><p className="text-xs text-ink-muted">Xalis (çatdırılma ilə)</p><b>{fmtAZN(s.net_saving)}</b></div>
                </div>
                <div className="mt-4">{s.conn ? <Badge tone={s.conn === 'accepted' ? 'green' : 'amber'}>{s.conn === 'accepted' ? 'Tərəfdaşsınız' : 'Sorğu göndərilib'}</Badge> : <Button size="sm" onClick={() => connect({ to_user: s.user_id, item_key: s.item_key, kind: 'supplier', saving: s.saving })}>Əlaqə yaratmaq istəyirəm</Button>}</div>
              </div>
            ))}
          </div>
        )}
      </Card>
      <Card title="Potensial alıcılar" subtitle="Sizin satdığınız məhsulu daha baha alan sahibkarlar" action={<ShoppingCart className="h-5 w-5 text-brand" />}>
        {!data.buyers.length ? <p className="text-sm text-ink-muted">Hazırda uyğun alıcı tapılmadı.</p> : (
          <div className="divide-y divide-line">
            {data.buyers.map((b: any, i: number) => (
              <div key={i} className="flex flex-wrap items-center gap-3 py-3">
                <div className="flex-1 min-w-[220px]"><p className="font-medium">{b.full_name} <span className="text-ink-muted font-normal">· {b.region}, {b.dist} km</span></p><p className="text-sm text-ink-muted">Ayda ~{b.monthly_qty} vahid {b.item_key} alır, {fmtAZN(b.their_price, 2)}-a. Sizin qiymət: {fmtAZN(b.my_price, 2)} → aylıq potensial satış {fmtAZN(b.potential)}</p></div>
                {b.conn ? <Badge tone="amber">Təklif göndərilib</Badge> : <Button size="sm" variant="secondary" onClick={() => connect({ to_user: b.user_id, item_key: b.item_key, kind: 'buyer' })}>Təklif göndər</Button>}
              </div>
            ))}
          </div>
        )}
      </Card>
      {data.connections.filter((c: any) => c.status === 'accepted').length > 0 && (
        <Card title="Tərəfdaşlarım">
          {data.connections.filter((c: any) => c.status === 'accepted').map((c: any) => {
            const other = c.from_user === me?.user?.id ? { n: c.to_name, p: c.to_phone } : { n: c.from_name, p: c.from_phone };
            return <div key={c.id} className="flex items-center gap-3 py-2 text-sm"><Handshake className="h-4 w-4 text-brand" /><b className="flex-1">{other.n}</b><span className="text-ink-muted">{c.item_key}</span><a href={`tel:${other.p}`} className="link flex items-center gap-1"><Phone className="h-3.5 w-3.5" />{other.p}</a></div>;
          })}
        </Card>
      )}
    </div>
  );
}
