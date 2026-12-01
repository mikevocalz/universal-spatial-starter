import { AsyncLocalStorage } from 'node:async_hooks';
import pg from 'pg';
import { squarePostgresDatabase, type SquareDatabase, type SquarePgPool, type SquareSql } from '../auth/square/postgres.ts';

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

/** A permission recheck inside a locked store mutation must reuse that
 * transaction's connection rather than exhaust the bounded runtime pool. */
export function squareHostDatabase(pool: pg.Pool): SquareDatabase {
  const raw = squarePostgresDatabase(squarePoolAdapter(pool));
  const context = new AsyncLocalStorage<SquareSql>();
  return {
    query: (sql, parameters) => (context.getStore() ?? raw).query(sql, parameters),
    async transaction(run) {
      if (context.getStore()) throw new Error('Nested Square host transaction');
      return raw.transaction((tx) => context.run(tx, () => run(tx)));
    },
  };
}
