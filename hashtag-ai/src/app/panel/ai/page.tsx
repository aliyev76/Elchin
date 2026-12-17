'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bot, Mic, Send, Check, X, ThumbsUp, ThumbsDown, Volume2, Trash2, ArrowRight, Sparkles } from 'lucide-react';
import { api, useApi } from '@/components/api';
import { Badge, Button, Spinner, useToast, cx } from '@/components/ui';
import { fmtAZN } from '@/lib/constants';

type Msg = { id?: number; role: 'user' | 'assistant'; content: string; meta?: any; feedback?: string | null };
const SUGGEST = ['4 kq paxlava satdım, kilosu 18 manatdan', 'Şəkər aldım, 60 manat', 'Bu ay qazancım nə qədərdir?', 'Paxlavanın qiyməti düzgündürmü?', 'Gələn ay üçün proqnoz', 'Instagram üçün reklam yaz', 'Anbarda nə tükənir?', 'Daha ucuz təchizatçı var?'];

export default function AiPage() {
  const toast = useToast();
  const { data, loading } = useApi<any>('/ai/chat');
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [rec, setRec] = useState(false);
  const [done, setDone] = useState<Record<number, 'saved' | 'cancelled'>>({});
  const recRef = useRef<any>(null);
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (data) setMsgs(data.items); }, [data]);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, busy]);

  const send = async (t?: string, voice = false) => {
    const message = (t ?? text).trim();
    if (!message || busy) return;
    setText('');
    setMsgs((m) => [...m, { role: 'user', content: message }]);
    setBusy(true);
    try {
      const r = await api('/ai/chat', { body: { message, voice } });
      setMsgs((m) => [...m, { id: r.id, role: 'assistant', content: r.reply, meta: { action: r.action, suggestions: r.suggestions, mode: r.mode } }]);
      if (voice) speak(r.reply);
    } catch (e: any) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const speak = (s: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const u = new SpeechSynthesisUtterance(s);
    const az = window.speechSynthesis.getVoices().find((v) => v.lang.startsWith('az')) ?? window.speechSynthesis.getVoices().find((v) => v.lang.startsWith('tr'));
    if (az) u.voice = az;
    u.lang = az?.lang ?? 'az-AZ';
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  };

  const toggleVoice = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return toast('Brauzeriniz səsli girişi dəstəkləmir. Chrome və ya Edge istifadə edin.', 'error');
    if (rec) { recRef.current?.stop(); return; }
    const r = new SR();
    r.lang = 'az-AZ';
    r.interimResults = true;
    r.continuous = false;
    let final = '';
    r.onresult = (e: any) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) final += e.results[i][0].transcript;
        else interim += e.results[i][0].transcript;
      }
      setText(final + interim);
    };
    r.onerror = (e: any) => { setRec(false); if (e.error !== 'no-speech') toast(e.error === 'not-allowed' ? 'Mikrofona icazə verilməyib' : 'Səs tanınmadı, yenidən cəhd edin', 'error'); };
    r.onend = () => { setRec(false); if (final.trim()) send(final, true); };
    recRef.current = r;
    r.start();
    setRec(true);
  };

  const confirmTx = async (idx: number, d: any) => {
    try {
      await api('/finance/transactions', { body: { ...d, source: 'ai' } });
      setDone((x) => ({ ...x, [idx]: 'saved' }));
      toast(`${d.type === 'income' ? 'Satış' : 'Xərc'} qeyd edildi: ${fmtAZN(d.amount, 2)}`);
    } catch (e: any) { toast(e.message, 'error'); }
  };
  const feedback = async (m: Msg, useful: boolean) => {
    if (!m.id) return;
    await api('/ai/feedback', { body: { id: m.id, useful } });
    setMsgs((x) => x.map((y) => (y === m ? { ...y, feedback: useful ? 'useful' : 'not_useful' } : y)));
  };
  const clear = async () => { await api('/ai/chat', { method: 'DELETE' }); setMsgs([]); };

  return (
    <div className="flex flex-col h-[calc(100vh-8.5rem)] lg:h-[calc(100vh-7rem)] max-w-4xl mx-auto">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand text-white"><Bot className="h-6 w-6" /></span>
          <div><h1 className="text-xl font-bold">AI biznes köməkçisi</h1><p className="text-sm text-ink-muted">Danışın və ya yazın — hesabı mən aparım.</p></div>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={data?.mode === 'llm' ? 'green' : 'amber'}>{data?.mode === 'llm' ? 'Dil modeli qoşulub' : 'Demo AI rejimi'}</Badge>
          {msgs.length > 0 && <button onClick={clear} className="p-2 rounded-lg text-ink-muted hover:text-red-600 hover:bg-red-50" aria-label="Söhbəti təmizlə"><Trash2 className="h-4 w-4" /></button>}
        </div>
      </div>

      <div className="card flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
        {loading ? <Spinner /> : msgs.length === 0 && (
          <div className="text-center py-8">
            <Sparkles className="h-10 w-10 text-brand mx-auto" />
            <p className="font-semibold text-lg mt-3">Nə etmək istəyirsiniz?</p>
            <p className="text-sm text-ink-muted mt-1">Mikrofon düyməsini basıb danışın, məsələn: “Bu gün 4 kilo paxlava satdım, kilosu 18 manatdan”.</p>
          </div>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={cx('flex', m.role === 'user' ? 'justify-end' : 'justify-start')}>
            <div className={cx('max-w-[85%] rounded-2xl px-4 py-3 text-[15px] leading-relaxed', m.role === 'user' ? 'bg-brand text-white rounded-br-md' : 'bg-brand-50 text-ink rounded-bl-md')}>
              <p className="whitespace-pre-wrap">{m.content}</p>
              {m.meta?.action?.type === 'record_transaction' && (
                <div className="mt-3 rounded-xl bg-white border border-line p-3 text-sm">
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                    <span className="text-ink-muted">Növ</span><b>{m.meta.action.data.type === 'income' ? 'Satış (gəlir)' : 'Xərc'}</b>
                    <span className="text-ink-muted">Məbləğ</span><b>{fmtAZN(m.meta.action.data.amount, 2)}</b>
                    {m.meta.action.data.qty && <><span className="text-ink-muted">Miqdar</span><b>{m.meta.action.data.qty} {m.meta.action.data.unit}</b></>}
                    {m.meta.action.data.item && <><span className="text-ink-muted">Məhsul</span><b>{m.meta.action.data.item}</b></>}
                    <span className="text-ink-muted">Kateqoriya</span><b>{m.meta.action.data.category}</b>
                  </div>
                  {done[i] === 'saved' ? <p className="mt-3 text-emerald-700 font-medium flex items-center gap-1"><Check className="h-4 w-4" />Maliyyə uçotuna yazıldı</p> : done[i] === 'cancelled' ? <p className="mt-3 text-ink-muted">Ləğv edildi</p> : (
                    <div className="flex gap-2 mt-3">
                      <Button size="sm" icon={<Check className="h-4 w-4" />} onClick={() => confirmTx(i, m.meta.action.data)}>Təsdiqlə</Button>
                      <Button size="sm" variant="ghost" icon={<X className="h-4 w-4" />} onClick={() => setDone((x) => ({ ...x, [i]: 'cancelled' }))}>Ləğv et</Button>
                    </div>
                  )}
                </div>
              )}
              {m.meta?.action?.type === 'link' && <Link href={m.meta.action.href} className="mt-2 inline-flex items-center gap-1 font-semibold text-brand">{m.meta.action.label}<ArrowRight className="h-4 w-4" /></Link>}
              {m.meta?.suggestions && <div className="flex flex-wrap gap-1.5 mt-3">{m.meta.suggestions.map((s: string) => <button key={s} onClick={() => send(s)} className="rounded-full bg-white border border-line px-3 py-1 text-sm hover:border-brand">{s}</button>)}</div>}
              {m.role === 'assistant' && m.id && (
                <div className="flex items-center gap-1 mt-2 -mb-1 text-ink-muted">
                  <button onClick={() => speak(m.content)} className="p-1 rounded hover:text-brand" aria-label="Səsli oxu"><Volume2 className="h-4 w-4" /></button>
                  <button onClick={() => feedback(m, true)} className={cx('p-1 rounded hover:text-brand', m.feedback === 'useful' && 'text-brand')} aria-label="Faydalı"><ThumbsUp className="h-4 w-4" /></button>
                  <button onClick={() => feedback(m, false)} className={cx('p-1 rounded hover:text-red-600', m.feedback === 'not_useful' && 'text-red-600')} aria-label="Faydasız"><ThumbsDown className="h-4 w-4" /></button>
                </div>
              )}
            </div>
          </div>
        ))}
        {busy && <div className="flex"><div className="bg-brand-50 rounded-2xl px-4 py-3 flex gap-1">{[0, 1, 2].map((i) => <span key={i} className="h-2 w-2 rounded-full bg-brand animate-bounce" style={{ animationDelay: `${i * 0.15}s` }} />)}</div></div>}
        <div ref={endRef} />
      </div>

      <div className="flex gap-2 overflow-x-auto py-3 -mx-1 px-1">
        {SUGGEST.map((s) => <button key={s} onClick={() => send(s)} className="shrink-0 rounded-full bg-white border border-line px-3.5 py-1.5 text-sm hover:border-brand hover:text-brand">{s}</button>)}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex gap-2">
        <button type="button" onClick={toggleVoice} className={cx('grid h-12 w-12 shrink-0 place-items-center rounded-xl border transition', rec ? 'bg-red-500 border-red-500 text-white recording' : 'bg-white border-line text-brand hover:border-brand')} aria-label={rec ? 'Dinləməni dayandır' : 'Səsli giriş'}>
          <Mic className="h-5 w-5" />
        </button>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder={rec ? 'Dinləyirəm…' : 'Mesaj yazın və ya mikrofonu basın…'} className="input !h-12 flex-1" aria-label="Mesaj" />
        <Button type="submit" className="!h-12" disabled={!text.trim() || busy} icon={<Send className="h-4 w-4" />}><span className="hidden sm:inline">Göndər</span></Button>
      </form>
    </div>
  );
}
