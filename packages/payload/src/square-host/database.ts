import pg from 'pg';
import type { SquarePgPool, SquareSql } from '../auth/square/postgres.ts';

/** Adapt pg without exposing its untyped query results to the auth plugin. */
export function squarePoolAdapter(pool: pg.Pool): SquarePgPool {
  return {
    query: <R extends Record<string, unknown>>(sql: string, parameters?: unknown[]) => pool.query<R>(sql, parameters),
    async connect() {
      const client = await pool.connect();
      const query: SquareSql['query'] = (sql, parameters) => client.query(sql, parameters);
      return { query, release: () => client.release() };
    },
  };
}
