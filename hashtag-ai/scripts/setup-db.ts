import fs from 'fs';
for (const f of ['.env.local', '.env']) if (fs.existsSync(f)) { process.loadEnvFile(f); break; }
import('../src/lib/db').then(async ({ setupDatabase, getDb }) => {
  const reset = process.argv.includes('--reset');
  const t = Date.now();
  await setupDatabase({ reset });
  const db = await getDb();
  const [s] = await db.query<any>(`SELECT (SELECT count(*) FROM users)::int AS users, (SELECT count(*) FROM products)::int AS products, (SELECT count(*) FROM regions)::int AS regions, (SELECT value FROM system_info WHERE key='geo_engine') AS geo`);
  console.log(`Baza hazırdır (${db.kind}, coğrafi mühərrik: ${s.geo}) — ${s.users} istifadəçi, ${s.products} məhsul, ${s.regions} rayon. ${Date.now() - t} ms`);
  console.log('Demo hesablar (şifrə: Demo123!): sahibkar@hashtag.az · sifarisci@hashtag.az · admin@hashtag.az');
  process.exit(0);
}).catch((e) => { console.error(e); process.exit(1); });
