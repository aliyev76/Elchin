import { NextResponse } from 'next/server';

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export const ok = (data: unknown, status = 200) => NextResponse.json(data, { status });

type Ctx = { params: Promise<Record<string, string>> };

/** API marşrutları üçün ümumi bükücü: xətaları vahid formatda qaytarır. */
export function route(fn: (req: Request, params: Record<string, string>) => Promise<unknown>) {
  return async (req: Request, ctx: Ctx) => {
    try {
      const params = ctx?.params ? await ctx.params : {};
      const r = await fn(req, params);
      if (r instanceof Response) return r;
      return NextResponse.json(r ?? { ok: true });
    } catch (e) {
      if (e instanceof ApiError) return NextResponse.json({ error: e.message }, { status: e.status });
      console.error(e);
      return NextResponse.json({ error: 'Gözlənilməz server xətası' }, { status: 500 });
    }
  };
}

export async function body<T = any>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new ApiError(400, 'Sorğu formatı yanlışdır');
  }
}

export function need<T>(v: T | null | undefined, msg = 'Tapılmadı', status = 404): T {
  if (v === null || v === undefined) throw new ApiError(status, msg);
  return v;
}

type StrOpts = { min?: number; max?: number };
export function str(v: unknown, field: string, opts?: StrOpts & { optional?: false }): string;
export function str(v: unknown, field: string, opts: StrOpts & { optional: true }): string | null;
export function str(v: unknown, field: string, opts: StrOpts & { optional?: boolean } = {}): string | null {
  if (v === undefined || v === null || v === '') {
    if (opts.optional) return null;
    throw new ApiError(400, `“${field}” sahəsi məcburidir`);
  }
  const s = String(v).trim();
  if (opts.min && s.length < opts.min) throw new ApiError(400, `“${field}” ən azı ${opts.min} simvol olmalıdır`);
  if (opts.max && s.length > opts.max) throw new ApiError(400, `“${field}” ən çoxu ${opts.max} simvol ola bilər`);
  return s;
}

type NumOpts = { min?: number; max?: number; int?: boolean };
export function num(v: unknown, field: string, opts?: NumOpts & { optional?: false }): number;
export function num(v: unknown, field: string, opts: NumOpts & { optional: true }): number | null;
export function num(v: unknown, field: string, opts: NumOpts & { optional?: boolean } = {}): number | null {
  if (v === undefined || v === null || v === '') {
    if (opts.optional) return null;
    throw new ApiError(400, `“${field}” sahəsi məcburidir`);
  }
  const n = Number(String(v).replace(',', '.'));
  if (!Number.isFinite(n)) throw new ApiError(400, `“${field}” rəqəm olmalıdır`);
  if (opts.int && !Number.isInteger(n)) throw new ApiError(400, `“${field}” tam ədəd olmalıdır`);
  if (opts.min !== undefined && n < opts.min) throw new ApiError(400, `“${field}” ${opts.min}-dən kiçik ola bilməz`);
  if (opts.max !== undefined && n > opts.max) throw new ApiError(400, `“${field}” ${opts.max}-dən böyük ola bilməz`);
  return n;
}
