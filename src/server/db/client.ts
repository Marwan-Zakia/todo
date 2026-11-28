import { Pool, type PoolClient, type QueryResultRow } from 'pg';

declare global {
  var __TODO_PG_POOL__: Pool | undefined;
}

function createPool(): Pool {
  const raw = process.env.DATABASE_URL;
  if (!raw) throw new Error('DATABASE_URL is required');
  const url = raw.replace(/channel_binding=[^&]*&?/g, '').replace(/[?&]$/, '');
  const local = /localhost|127\.0\.0\.1/.test(url);
  return new Pool({
    connectionString: url,
    ssl: local ? false : { rejectUnauthorized: false },
    max: 5,
    idleTimeoutMillis: 10_000,
  });
}

export function pool(): Pool {
  globalThis.__TODO_PG_POOL__ ??= createPool();
  return globalThis.__TODO_PG_POOL__;
}

export type Db = Pick<PoolClient, 'query'>;

export async function query<T extends QueryResultRow>(sql: string, args: unknown[] = [], db: Db = pool()) {
  const result = await db.query<T>(sql, args);
  return result.rows;
}

export async function queryOne<T extends QueryResultRow>(sql: string, args: unknown[] = [], db: Db = pool()) {
  const rows = await query<T>(sql, args, db);
  return rows[0] ?? null;
}
