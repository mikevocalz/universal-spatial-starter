import type { PoolConfig } from 'pg';

/** Only the explicitly disposable repository test service or an isolated socket. */
export function conciergeTestPg(): PoolConfig | undefined {
  const socket = process.env.CONCIERGE_TEST_PG_SOCKET;
  if (socket) {
    if (!socket.startsWith('/') || socket.includes('\n')) throw new Error('Expected an isolated Postgres Unix socket');
    return { host: socket, database: 'postgres' };
  }
  const raw = process.env.ATELIER_TEST_DATABASE_URL;
  if (!raw) return undefined;
  const url = new URL(raw);
  if (url.protocol !== 'postgresql:' || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
      url.pathname !== '/starter_test' || url.search || url.hash || !url.username || !url.password) {
    throw new Error('Concierge requires a disposable localhost starter_test database');
  }
  return {
    host: url.hostname.replace(/^\[|\]$/g, ''), port: Number(url.port || '5432'), user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password), database: 'postgres',
  };
}
