import pg from 'pg';
import { readDatabaseUrl } from '../env.ts';
import { reportError } from '../hooks.ts';

let pool: pg.Pool | undefined;

export function demoDb(): pg.Pool {
  if (!pool) {
    pool = new pg.Pool({ connectionString: readDatabaseUrl(process.env), max: 3 });
    pool.on('error', () => reportError('webhooks', new Error('Demo database idle connection failed'), {}));
  }
  return pool;
}
