'use client';
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import { X, Loader2, CheckCircle2, AlertTriangle, Info, Star } from 'lucide-react';
import type { Tone } from '@/lib/constants';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

// ---------------------------------------------------------------- Düymə
type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'soft'; size?: 'sm' | 'md' | 'lg'; loading?: boolean; href?: string; icon?: React.ReactNode };
export function Button({ variant = 'primary', size = 'md', loading, className, children, href, icon, disabled, ...rest }: BtnProps) {
  const cls = cx(
    'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition select-none whitespace-nowrap disabled:opacity-60 disabled:cursor-not-allowed',
    size === 'sm' && 'h-9 px-3.5 text-sm',
    size === 'md' && 'h-11 px-5 text-[15px]',
    size === 'lg' && 'h-[52px] px-7 text-base',
    variant === 'primary' && 'bg-brand text-white hover:bg-brand-700 active:bg-brand-800 shadow-[0_6px_16px_-6px_rgba(20,81,186,.55)]',
    variant === 'secondary' && 'bg-white text-brand border border-brand/30 hover:border-brand hover:bg-brand-50',
    variant === 'soft' && 'bg-brand-50 text-brand hover:bg-brand-100',
    variant === 'ghost' && 'text-ink-soft hover:bg-brand-50 hover:text-brand',
    variant === 'danger' && 'bg-white text-red-600 border border-red-200 hover:bg-red-50',
    className,
  );
  const inner = (
    <>
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : icon}
      {children}
    </>
  );
  if (href) return <Link href={href} className={cls}>{inner}</Link>;
  return (
    <button className={cls} disabled={disabled || loading} {...rest}>
      {inner}
    </button>
  );
}

// ---------------------------------------------------------------- Nişan
const toneCls: Record<Tone, string> = {
  blue: 'bg-brand-50 text-brand border-brand-200',
  green: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  amber: 'bg-amber-50 text-amber-700 border-amber-200',
  red: 'bg-red-50 text-red-700 border-red-200',
  gray: 'bg-slate-50 text-slate-600 border-slate-200',
  violet: 'bg-violet-50 text-violet-700 border-violet-200',
};
export function Badge({ tone = 'blue', children, className }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  return <span className={cx('inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap', toneCls[tone], className)}>{children}</span>;
}
export function StatusBadge({ map, value }: { map: Record<string, { label: string; tone: Tone }>; value: string }) {
  const s = map[value] ?? { label: value, tone: 'gray' as Tone };
  return <Badge tone={s.tone}>{s.label}</Badge>;
}

// ---------------------------------------------------------------- Kart və bölmələr
export function Card({ children, className, title, action, subtitle, pad = true }: { children: React.ReactNode; className?: string; title?: React.ReactNode; subtitle?: React.ReactNode; action?: React.ReactNode; pad?: boolean }) {
  return (
    <section className={cx('card', className)}>
      {(title || action) && (
        <header className="flex items-start justify-between gap-3 px-5 pt-5 pb-3">
          <div>
            {title && <h3 className="text-base font-semibold text-ink">{title}</h3>}
            {subtitle && <p className="text-sm text-ink-muted mt-0.5">{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      <div className={cx(pad && 'px-5 pb-5', !title && !action && pad && 'pt-5')}>{children}</div>
    </section>
  );
}

export function PageHeader({ title, subtitle, actions, icon }: { title: string; subtitle?: React.ReactNode; actions?: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between mb-6">
      <div className="flex items-start gap-3">
        {icon && <div className="mt-0.5 grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand shrink-0">{icon}</div>}
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">{title}</h1>
          {subtitle && <p className="text-ink-muted mt-1 text-[15px]">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Stat({ label, value, hint, icon, tone = 'blue', trend }: { label: string; value: React.ReactNode; hint?: React.ReactNode; icon?: React.ReactNode; tone?: 'blue' | 'green' | 'amber' | 'red'; trend?: number | null }) {
  const iconTone = { blue: 'bg-brand-50 text-brand', green: 'bg-emerald-50 text-emerald-600', amber: 'bg-amber-50 text-amber-600', red: 'bg-red-50 text-red-600' }[tone];
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <span className="text-sm text-ink-muted">{label}</span>
        {icon && <span className={cx('grid h-9 w-9 place-items-center rounded-lg', iconTone)}>{icon}</span>}
      </div>
      <div className="mt-2 text-[26px] font-bold tracking-tight text-ink tabular-nums">{value}</div>
      {(hint || trend !== undefined) && (
        <div className="mt-1 flex items-center gap-2 text-xs text-ink-muted">
          {trend !== undefined && trend !== null && <span className={trend >= 0 ? 'text-emerald-600 font-medium' : 'text-red-600 font-medium'}>{trend >= 0 ? '▲' : '▼'} {Math.abs(trend)}%</span>}
          {hint}
        </div>
      )}
    </div>
  );
}

export function Empty({ icon, title, text, action }: { icon?: React.ReactNode; title: string; text?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6">
      {icon && <div className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand mb-4">{icon}</div>}
      <p className="font-semibold text-ink">{title}</p>
      {text && <p className="text-sm text-ink-muted mt-1 max-w-sm">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Spinner({ label = 'Yüklənir…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-12 text-ink-muted text-sm">
      <Loader2 className="h-5 w-5 animate-spin text-brand" /> {label}
    </div>
  );
}

export function ErrorBox({ error, onRetry }: { error: string; onRetry?: () => void }) {
  return (
    <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 flex items-center justify-between gap-3">
      <span>{error}</span>
      {onRetry && <Button size="sm" variant="danger" onClick={onRetry}>Yenidən cəhd et</Button>}
    </div>
  );
}

export function Callout({ tone = 'blue', title, children, icon }: { tone?: 'blue' | 'amber' | 'green' | 'red'; title?: string; children: React.ReactNode; icon?: React.ReactNode }) {
  const c = { blue: 'bg-brand-50 border-brand-200 text-ink', amber: 'bg-amber-50 border-amber-200 text-amber-900', green: 'bg-emerald-50 border-emerald-200 text-emerald-900', red: 'bg-red-50 border-red-200 text-red-900' }[tone];
  return (
    <div className={cx('rounded-xl border p-4 text-sm flex gap-3', c)}>
      {icon ?? (tone === 'amber' || tone === 'red' ? <AlertTriangle className="h-5 w-5 shrink-0" /> : tone === 'green' ? <CheckCircle2 className="h-5 w-5 shrink-0" /> : <Info className="h-5 w-5 shrink-0 text-brand" />)}
      <div>
        {title && <p className="font-semibold mb-0.5">{title}</p>}
        <div className="leading-relaxed">{children}</div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Forma elementləri
export function Field({ label, hint, error, children, className }: { label: string; hint?: string; error?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cx('block', className)}>
      <span className="label">{label}</span>
      {children}
      {error ? <span className="text-xs text-red-600 mt-1 block">{error}</span> : hint && <span className="hint block">{hint}</span>}
    </label>
  );
}
export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...p }, ref) {
  return <input ref={ref} className={cx('input', className)} {...p} />;
});
export function Select({ className, children, ...p }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cx('input appearance-none bg-[url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2712%27 height=%2712%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%236B7F99%27 stroke-width=%272.5%27%3E%3Cpath d=%27m6 9 6 6 6-6%27/%3E%3C/svg%3E")] bg-[right_14px_center] bg-no-repeat pr-9', className)} {...p}>
      {children}
    </select>
  );
}
export function Textarea({ className, ...p }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cx('input min-h-[96px]', className)} {...p} />;
}

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { value: T; label: React.ReactNode; count?: number }[] }) {
  return (
    <div className="inline-flex rounded-xl bg-brand-50 p-1 gap-1 overflow-x-auto max-w-full">
      {items.map((i) => (
        <button key={i.value} type="button" onClick={() => onChange(i.value)}
          className={cx('h-9 px-4 rounded-lg text-sm font-medium transition whitespace-nowrap', value === i.value ? 'bg-white text-brand shadow-sm' : 'text-ink-soft hover:text-brand')}>
          {i.label}
          {i.count !== undefined && <span className={cx('ml-1.5 rounded-full px-1.5 text-xs', value === i.value ? 'bg-brand-50' : 'bg-white/70')}>{i.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Progress({ value, tone = 'blue' }: { value: number; tone?: 'blue' | 'green' | 'amber' }) {
  const c = { blue: 'bg-brand', green: 'bg-emerald-500', amber: 'bg-amber-500' }[tone];
  return (
    <div className="h-2 w-full rounded-full bg-brand-50 overflow-hidden">
      <div className={cx('h-full rounded-full transition-all', c)} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function Stars({ value, onChange, size = 18 }: { value: number; onChange?: (v: number) => void; size?: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" role={onChange ? 'radiogroup' : undefined}>
      {[1, 2, 3, 4, 5].map((i) => (
        <button key={i} type="button" disabled={!onChange} onClick={() => onChange?.(i)} aria-label={`${i} ulduz`} className={cx(!onChange && 'cursor-default')}>
          <Star style={{ width: size, height: size }} className={i <= Math.round(value) ? 'fill-amber-400 text-amber-400' : 'text-slate-300'} />
        </button>
      ))}
    </span>
  );
}

// ---------------------------------------------------------------- Modal
export function Modal({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; footer?: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-ink/40 backdrop-blur-[2px]" onClick={onClose} />
      <div className={cx('relative w-full bg-white rounded-t-2xl sm:rounded-2xl shadow-pop max-h-[92vh] flex flex-col', wide ? 'sm:max-w-3xl' : 'sm:max-w-lg')}>
        <div className="flex items-center justify-between px-6 pt-5 pb-3 border-b border-line">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-brand-50" aria-label="Bağla"><X className="h-5 w-5" /></button>
        </div>
        <div className="px-6 py-5 overflow-y-auto">{children}</div>
        {footer && <div className="px-6 py-4 border-t border-line flex justify-end gap-2 bg-brand-50/40 rounded-b-2xl">{footer}</div>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Bildiriş (toast)
type Toast = { id: number; text: string; tone: 'success' | 'error' | 'info' };
const ToastCtx = createContext<(text: string, tone?: Toast['tone']) => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((text: string, tone: Toast['tone'] = 'success') => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x, { id, text, tone }]);
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), tone === 'error' ? 6500 : 4500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed top-4 right-4 z-[60] flex flex-col gap-2 w-[min(380px,calc(100vw-2rem))]" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={cx('rounded-xl border px-4 py-3 text-sm shadow-pop bg-white flex gap-2.5 items-start', t.tone === 'error' ? 'border-red-200' : 'border-line')}>
            {t.tone === 'success' ? <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" /> : t.tone === 'error' ? <AlertTriangle className="h-5 w-5 text-red-600 shrink-0" /> : <Info className="h-5 w-5 text-brand shrink-0" />}
            <span className="leading-snug">{t.text}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

// ---------------------------------------------------------------- Cədvəl
export function Table({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cx('overflow-x-auto', className)}>
      <table className="table">{children}</table>
    </div>
  );
}
