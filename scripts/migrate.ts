import { pool } from '../src/server/db/client';
import { migrations } from '../src/server/db/migrations';

async function main() {
  // Neon's pooler runs in transaction mode, which breaks the advisory lock; use the direct URL when given.
  if (process.env.DATABASE_URL_UNPOOLED) process.env.DATABASE_URL = process.env.DATABASE_URL_UNPOOLED;
  const client = await pool().connect();
  try {
    await client.query('SELECT pg_advisory_lock(727001)');
    await client.query(`CREATE TABLE IF NOT EXISTS _migrations (id text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`);
    const { rows } = await client.query<{ id: string }>('SELECT id FROM _migrations');
    const done = new Set(rows.map((r) => r.id));
    let applied = 0;
    for (const m of migrations) {
      if (done.has(m.id)) continue;
      await client.query('BEGIN');
      try {
        await client.query(m.sql);
        await client.query('INSERT INTO _migrations (id) VALUES ($1)', [m.id]);
        await client.query('COMMIT');
        console.log(`Applied ${m.id}`);
        applied++;
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      }
    }
    console.log(applied ? `Applied ${applied} migration(s).` : 'Database is up to date.');
  } finally {
    await client.query('SELECT pg_advisory_unlock(727001)').catch(() => {});
    client.release();
    await pool().end();
  }
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
