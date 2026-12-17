import { NextResponse } from 'next/server';
import { ApiError } from '@/lib/http';

export type Handler = (ctx: { req: Request; params: Record<string, string>; url: URL }) => Promise<unknown>;
export type RouteDef = [method: string, pattern: string, handler: Handler];

const compiled: { method: string; re: RegExp; keys: string[]; handler: Handler }[] = [];

export function register(defs: RouteDef[]) {
  for (const [method, pattern, handler] of defs) {
    const keys: string[] = [];
    const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => (keys.push(k), '([^/]+)')) + '/?$');
    compiled.push({ method, re, keys, handler });
  }
}

export async function dispatch(req: Request, path: string) {
  const url = new URL(req.url);
  try {
    let methodMismatch = false;
    for (const r of compiled) {
      const m = r.re.exec(path);
      if (!m) continue;
      if (r.method !== req.method) {
        methodMismatch = true;
        continue;
      }
      const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
      const out = await r.handler({ req, params, url });
      if (out instanceof Response) return out;
      return NextResponse.json(out ?? { ok: true });
    }
    return NextResponse.json({ error: methodMismatch ? 'Metod dəstəklənmir' : 'Endpoint tapılmadı' }, { status: methodMismatch ? 405 : 404 });
  } catch (e) {
    if (e instanceof ApiError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error(e);
    return NextResponse.json({ error: 'Gözlənilməz server xətası' }, { status: 500 });
  }
}

export const csv = (rows: Record<string, unknown>[], filename: string) => {
  const cols = rows.length ? Object.keys(rows[0]) : [];
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
    return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const body = '\ufeff' + [cols.join(';'), ...rows.map((r) => cols.map((c) => esc(r[c])).join(';'))].join('\n');
  return new Response(body, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="${filename}"` } });
};
