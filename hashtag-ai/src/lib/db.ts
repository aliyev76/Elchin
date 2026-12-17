import path from 'path';
import fs from 'fs';

// Verilənlər bazası qatı.
// DATABASE_URL təyin olunubsa — PostgreSQL (PostGIS ilə və ya onsuz).
// Təyin olunmayıbsa — PGlite (WebAssembly-də işləyən tam PostgreSQL), məlumatlar ./.data qovluğunda saxlanılır.

export type Q = <T = any>(sql: string, params?: unknown[]) => Promise<T[]>;
export interface Db {
  kind: 'postgres' | 'pglite';
  query: Q;
  exec: (sql: string) => Promise<void>;
  tx: <T>(fn: (q: Q) => Promise<T>) => Promise<T>;
}

const g = globalThis as unknown as { __hsdb?: Promise<Db>; __hsready?: Promise<void> };

async function connect(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const pgmod: any = await import('pg');
    const pg = pgmod.default ?? pgmod;
    pg.types.setTypeParser(1700, (v: string) => parseFloat(v));
    pg.types.setTypeParser(20, (v: string) => parseInt(v, 10));
    pg.types.setTypeParser(1082, (v: string) => v); // DATE sətir kimi
    const pool = new pg.Pool({ connectionString: url, max: 10 });
    const query: Q = async (sql, params) => (await pool.query(sql, params as any[])).rows;
    return {
      kind: 'postgres',
      query,
      exec: async (sql) => {
        await pool.query(sql);
      },
      tx: async (fn) => {
        const c = await pool.connect();
        try {
          await c.query('BEGIN');
          const r = await fn(async (s: string, p?: unknown[]) => (await c.query(s, p as any[])).rows);
          await c.query('COMMIT');
          return r;
        } catch (e) {
          await c.query('ROLLBACK');
          throw e;
        } finally {
          c.release();
        }
      },
    };
  }
  const { PGlite, types } = await import('@electric-sql/pglite');
  const dir = path.join(process.cwd(), '.data', 'pglite');
  fs.mkdirSync(dir, { recursive: true });
  const db = new PGlite(dir, {
    parsers: {
      [types.NUMERIC]: (v: string) => parseFloat(v),
      [types.INT8]: (v: string) => parseInt(v, 10),
      [types.DATE]: (v: string) => v,
    },
  });
  await db.waitReady;
  return {
    kind: 'pglite',
    query: async (sql, params) => (await db.query(sql, params as any[])).rows as any,
    exec: async (sql) => {
      await db.exec(sql);
    },
    tx: async (fn) => db.transaction(async (t) => fn(async (s: string, p?: unknown[]) => (await t.query(s, p as any[])).rows as any)),
  };
}

export function getDb(): Promise<Db> {
  if (!g.__hsdb) g.__hsdb = connect();
  return g.__hsdb;
}

/** Sxemi yaradır, PostGIS-i aktivləşdirməyə çalışır və sintetik məlumatları yükləyir. */
export async function setupDatabase(opts: { reset?: boolean } = {}) {
  const db = await getDb();
  if (opts.reset) await db.exec('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  const schema = fs.readFileSync(path.join(process.cwd(), 'db', 'schema.sql'), 'utf8');
  await db.exec(schema);
  let geo = 'haversine';
  if (db.kind === 'postgres') {
    try {
      await db.exec('CREATE EXTENSION IF NOT EXISTS postgis;');
      await db.exec(`
        ALTER TABLE users ADD COLUMN IF NOT EXISTS geog geography(Point,4326)
          GENERATED ALWAYS AS (CASE WHEN lat IS NULL OR lng IS NULL THEN NULL ELSE ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography END) STORED;
        CREATE INDEX IF NOT EXISTS users_geog_idx ON users USING GIST (geog);
        CREATE OR REPLACE FUNCTION km_between(lat1 DOUBLE PRECISION, lng1 DOUBLE PRECISION, lat2 DOUBLE PRECISION, lng2 DOUBLE PRECISION)
        RETURNS DOUBLE PRECISION LANGUAGE sql IMMUTABLE AS $$
          SELECT ST_Distance(ST_SetSRID(ST_MakePoint(lng1, lat1),4326)::geography, ST_SetSRID(ST_MakePoint(lng2, lat2),4326)::geography) / 1000.0
        $$;`);
      geo = 'postgis';
    } catch {
      geo = 'haversine';
    }
  }
  await db.query(`INSERT INTO system_info(key, value) VALUES ('geo_engine', $1), ('db_kind', $2)
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, [geo, db.kind]);
  const { seed } = await import('./seed');
  await seed(db);
}

/** Hər sorğudan əvvəl çağırılır: baza boşdursa avtomatik qurur. */
export async function ensureReady() {
  if (!g.__hsready) {
    g.__hsready = (async () => {
      const db = await getDb();
      const r = await db.query<{ t: string | null }>(`SELECT to_regclass('public.users')::text AS t`);
      if (!r[0]?.t) await setupDatabase();
    })().catch((e) => {
      g.__hsready = undefined;
      throw e;
    });
  }
  return g.__hsready;
}

export async function q<T = any>(sql: string, params?: unknown[]): Promise<T[]> {
  await ensureReady();
  const db = await getDb();
  return db.query<T>(sql, params);
}

export async function one<T = any>(sql: string, params?: unknown[]): Promise<T | null> {
  const r = await q<T>(sql, params);
  return r[0] ?? null;
}

export async function tx<T>(fn: (q: Q) => Promise<T>): Promise<T> {
  await ensureReady();
  const db = await getDb();
  return db.tx(fn);
}
