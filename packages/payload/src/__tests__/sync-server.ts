// A real Payload over HTTP for apps/medusa's sync tests
// (apps/medusa/integration-tests/http/payload-sync.spec.ts). Not a test file:
// the Medusa suite starts it as a child process, kills it mid-sync and starts
// it again on the same database.
//
//   SYNC_SERVER_DATABASE_URL  a local database whose name ends in _test
//   SYNC_SERVER_PORT          port on 127.0.0.1
//   SYNC_SERVER_API_KEY       the service account's key, made up by the test
//   SYNC_SERVER_FRESH=1       reset the local test schemas, migrate, and create the account
//
// Bunny Storage is an in-memory store at the fetch boundary, as in
// content.integration.test.ts, so the content seed's uploads run the real hooks.
import { createServer } from 'node:http';
import { applyTestEnv } from './load-config.ts';

const required = (name: string, value: string | undefined): string => {
  if (!value) throw new Error(`${name} is not set.`);
  return value;
};

const databaseUrl = required('SYNC_SERVER_DATABASE_URL', process.env.SYNC_SERVER_DATABASE_URL);
const parsed = new URL(databaseUrl);
if (!['localhost', '127.0.0.1'].includes(parsed.hostname) || !/_test$/.test(parsed.pathname)) {
  throw new Error('SYNC_SERVER_DATABASE_URL must name a local database ending in _test.');
}
const port = Number(required('SYNC_SERVER_PORT', process.env.SYNC_SERVER_PORT));
const apiKey = required('SYNC_SERVER_API_KEY', process.env.SYNC_SERVER_API_KEY);

process.env.DATABASE_URL = databaseUrl;
process.env.BUNNY_STORAGE_ZONE = 'atelier-test';
process.env.BUNNY_STORAGE_PASSWORD = 'test-only-storage-key';
process.env.BUNNY_CDN_URL = 'https://cdn.atelier.test';
applyTestEnv();

const bunny = new Map<string, Uint8Array>();
const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  if (!url.hostname.endsWith('storage.bunnycdn.com')) return realFetch(input as never, init);
  const key = decodeURIComponent(url.pathname.replace(/^\/atelier-test\//, ''));
  if (init?.method === 'PUT') {
    bunny.set(key, new Uint8Array(init.body as Uint8Array));
    return new Response('', { status: 201 });
  }
  if (init?.method === 'DELETE') {
    bunny.delete(key);
    return new Response('', { status: 200 });
  }
  const body = bunny.get(key);
  return body ? new Response(new Uint8Array(body)) : new Response('', { status: 404 });
}) as typeof fetch;

const { getPayload } = await import('payload');
const { default: config } = await import('../payload.config.ts');
const { handlePayloadRequest } = await import('../handler.ts');
const payload = await getPayload({ config: await config });

if (process.env.SYNC_SERVER_FRESH === '1') {
  const { sql } = await import('@payloadcms/db-postgres');
  const db = payload.db as unknown as { drizzle: { execute: (query: unknown) => Promise<unknown> } };
  // The private concierge ledger is migrated alongside Payload, but lives
  // outside its schema. Only an explicit fresh run of the disposable local
  // _test database resets it; a crash/restart must retain both schemas.
  await db.drizzle.execute(sql`DROP SCHEMA IF EXISTS "atelier_concierge" CASCADE`);
  await db.drizzle.execute(sql`DROP SCHEMA IF EXISTS "payload" CASCADE`);
  const { migrations } = await import('../migrations/index.ts');
  await payload.db.migrate({ migrations: migrations as never });
  await payload.create({ collection: 'service-accounts', data: { name: 'Medusa sync (test)', enableAPIKey: true, apiKey } as never, overrideAccess: true });
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', `http://127.0.0.1:${port}`);
    if (url.pathname === '/__test/ready') {
      res.writeHead(200).end('ok');
      return;
    }
    if (url.pathname === '/__test/seed-content' && req.method === 'POST') {
      const { seedContent } = await import('../seed/content.ts');
      const result = await seedContent(payload, { catalogPhotos: true });
      res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(result));
      return;
    }
    // A signed-in staff member for the merchant walkthrough
    // (apps/medusa/integration-tests/http/merchant-walkthrough.spec.ts):
    // signs up through Better Auth, takes the role, signs in, and answers
    // with the session cookie the test then sends as that person.
    if (url.pathname === '/__test/staff-session' && req.method === 'POST') {
      const body: Buffer[] = [];
      for await (const chunk of req) body.push(chunk as Buffer);
      const { email, role } = JSON.parse(Buffer.concat(body).toString()) as { email: string; role: string };
      const origin = process.env.BETTER_AUTH_URL!;
      const auth = (path: string, data: unknown) =>
        handlePayloadRequest(new Request(`${origin}/payload-api/auth/${path}`, { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify(data) }));
      const password = 'walkthrough horse battery';
      const signUp = await auth('sign-up/email', { email, password, name: role });
      if (signUp.status !== 200) throw new Error(`sign-up answered ${signUp.status}: ${await signUp.text()}`);
      const { docs } = await payload.find({ collection: 'users', where: { email: { equals: email } }, overrideAccess: true });
      await payload.update({ collection: 'users', id: docs[0]!.id, data: { role } as never, overrideAccess: true });
      const signIn = await auth('sign-in/email', { email, password });
      if (signIn.status !== 200) throw new Error(`sign-in answered ${signIn.status}: ${await signIn.text()}`);
      const cookie = signIn.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
      res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ cookie, origin }));
      return;
    }
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    const headers = new Headers();
    for (const [name, value] of Object.entries(req.headers)) if (typeof value === 'string') headers.set(name, value);
    const body = chunks.length > 0 && req.method !== 'GET' && req.method !== 'HEAD' ? Buffer.concat(chunks) : undefined;
    const response = await handlePayloadRequest(new Request(url, { method: req.method, headers, body }));
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    const detail = (error as { data?: unknown }).data;
    res.writeHead(500, { 'content-type': 'application/json' }).end(JSON.stringify({ error: String(error), detail }));
  }
});
server.listen(port, '127.0.0.1', () => console.log(`sync-server listening on ${port}`));
