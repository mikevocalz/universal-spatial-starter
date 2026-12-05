// The CRM's order history reader (medusa-history.ts) against a real, locally
// booted apps/medusa: no fake Medusa. It runs when ATELIER_MEDUSA_TEST_URL
// names a local Medusa that `pnpm --filter medusa seed` has set up, and skips
// otherwise. CI's `medusa` job boots one and runs this file next to
// packages/commerce's live test (.github/workflows/ci.yml).
//
//   ATELIER_MEDUSA_TEST_URL             http://localhost:9000 (local hosts only)
//   ATELIER_MEDUSA_TEST_ADMIN_EMAIL     an admin made with `medusa user -e ... -p ...`
//   ATELIER_MEDUSA_TEST_ADMIN_PASSWORD
//   ATELIER_CRM_TEST_PAYLOAD_DATABASE_URL  Optional, a separate loopback database ending in _test.
//   ATELIER_CRM_TEST_MEDUSA_DATABASE_URL   Required when the Payload URL is set; the local Medusa fixture database.
//     Together these run the combined CRM acceptance case. Medusa's Better Auth issuer and
//     JWKS must point to the test Payload HTTP listener at http://localhost:3000.
//
// Two shoppers each place a test order through the Store API, paid on
// Medusa's system provider (no Stripe). The test then makes a secret API key,
// the one Payload's server holds as MEDUSA_ADMIN_API_KEY, and reads each
// shopper's history with the same `readCommerceHistory` the CRM profile
// calls: each sees only their own order. The key is revoked at the end.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { after, before, describe, it } from 'node:test';
import { applyTestEnv, TEST_ENV } from '../__tests__/load-config.ts';
import { readCommerceHistory } from './medusa-history.ts';

const baseUrl = process.env.ATELIER_MEDUSA_TEST_URL;
const payloadDbUrl = process.env.ATELIER_CRM_TEST_PAYLOAD_DATABASE_URL;
const SYSTEM_PROVIDER_ID = 'pp_system_default';
// Names the seed gives them (apps/medusa/src/scripts/seed.ts, STORE).
const WEB_KEY_TITLE = 'ATELIER Web storefront';
const WEB_CHANNEL = 'ATELIER Web';
const REGION = 'United States';
const PARCEL = 'Parcel';
const ADDRESS = { first_name: 'Ada', last_name: 'Shopper', address_1: '1 Main Street', city: 'New York', province: 'NY', postal_code: '10001', country_code: 'us' };

function assertLocal(url: string): void {
  const { hostname } = new URL(url);
  if (!['localhost', '127.0.0.1', '[::1]'].includes(hostname)) {
    throw new Error(`ATELIER_MEDUSA_TEST_URL must be a local Medusa (it creates products, orders and an API key); got host ${hostname}.`);
  }
}

describe('CRM order history against a running apps/medusa', { skip: baseUrl === undefined ? 'ATELIER_MEDUSA_TEST_URL is not set' : false }, () => {
  const url = baseUrl ?? '';
  let adminToken = '';
  let webKey = '';
  let regionId = '';
  let variantId = '';
  let secret = { id: '', token: '' };

  const http = async <T>(path: string, init: { method?: string; body?: unknown; headers?: Record<string, string> } = {}): Promise<T> => {
    const response = await fetch(url + path, {
      method: init.method ?? 'GET',
      redirect: 'error',
      headers: { 'content-type': 'application/json', ...init.headers },
      ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
    });
    const text = await response.text();
    if (!response.ok) throw new Error(`${init.method ?? 'GET'} ${path} answered ${response.status}: ${text.slice(0, 200)}`);
    return (text === '' ? {} : JSON.parse(text)) as T;
  };
  const admin = <T>(path: string, init: { method?: string; body?: unknown } = {}) => http<T>(path, { ...init, headers: { authorization: `Bearer ${adminToken}` } });
  const store = <T>(path: string, init: { method?: string; body?: unknown } = {}) => http<T>(path, { method: 'POST', ...init, headers: { 'x-publishable-api-key': webKey } });
  const env = (apiKey: string) => ({ backendUrl: new URL(url).origin, apiKey, regionId: undefined, salesChannelId: undefined });

  /** A test order placed through the Store API by `email`; Medusa records it for a customer with that email. */
  async function placeOrder(email: string, token?: string): Promise<{ id: string; customerId: string }> {
    const shopper = <T>(path: string, init: { method?: string; body?: unknown } = {}) => http<T>(path, {
      method: 'POST',
      ...init,
      headers: { 'x-publishable-api-key': webKey, ...(token === undefined ? {} : { authorization: `Bearer ${token}` }) },
    });
    const { cart } = await shopper<{ cart: { id: string } }>('/store/carts', { body: { region_id: regionId, email } });
    await shopper(`/store/carts/${cart.id}/line-items`, { body: { variant_id: variantId, quantity: 1 } });
    await shopper(`/store/carts/${cart.id}`, { body: { shipping_address: ADDRESS } });
    const { shipping_options } = await shopper<{ shipping_options: { id: string; name: string }[] }>(`/store/shipping-options?cart_id=${cart.id}`, { method: 'GET' });
    const parcel = shipping_options.find((o) => o.name === PARCEL) ?? assert.fail('the seed’s Parcel option is offered');
    await shopper(`/store/carts/${cart.id}/shipping-methods`, { body: { option_id: parcel.id } });
    const { payment_collection } = await shopper<{ payment_collection: { id: string } }>('/store/payment-collections', { body: { cart_id: cart.id } });
    await shopper(`/store/payment-collections/${payment_collection.id}/payment-sessions`, { body: { provider_id: SYSTEM_PROVIDER_ID } });
    const done = await shopper<{ type: string; order?: { id: string } }>(`/store/carts/${cart.id}/complete`, { body: {} });
    assert.equal(done.type, 'order');
    const { order } = await admin<{ order: { id: string; customer_id: string } }>(`/admin/orders/${done.order!.id}?fields=id,customer_id`);
    assert.match(order.customer_id, /^cus_/);
    return { id: order.id, customerId: order.customer_id };
  }

  before(async () => {
    assertLocal(url);
    const email = process.env.ATELIER_MEDUSA_TEST_ADMIN_EMAIL;
    const password = process.env.ATELIER_MEDUSA_TEST_ADMIN_PASSWORD;
    assert.ok(email && password, 'Set ATELIER_MEDUSA_TEST_ADMIN_EMAIL and ATELIER_MEDUSA_TEST_ADMIN_PASSWORD.');
    adminToken = (await http<{ token: string }>('/auth/user/emailpass', { method: 'POST', body: { email, password } })).token;

    const { api_keys } = await admin<{ api_keys: { title: string; token: string; revoked_at: string | null }[] }>('/admin/api-keys?type=publishable&fields=title,token,revoked_at');
    webKey = api_keys.find((k) => k.title === WEB_KEY_TITLE && k.revoked_at === null)?.token ?? assert.fail(`No publishable key "${WEB_KEY_TITLE}": run the seed.`);
    const { regions } = await admin<{ regions: { id: string; name: string; payment_providers: { id: string }[] }[] }>('/admin/regions?fields=id,name,*payment_providers');
    const region = regions.find((r) => r.name === REGION) ?? assert.fail(`No region "${REGION}": run the seed.`);
    assert.ok(region.payment_providers.some((p) => p.id === SYSTEM_PROVIDER_ID), 'The region must offer the system provider (local development seed).');
    regionId = region.id;
    const { sales_channels } = await admin<{ sales_channels: { id: string; name: string }[] }>('/admin/sales-channels?fields=id,name');
    const channel = sales_channels.find((c) => c.name === WEB_CHANNEL) ?? assert.fail(`No sales channel "${WEB_CHANNEL}".`);
    const { shipping_profiles } = await admin<{ shipping_profiles: { id: string }[] }>('/admin/shipping-profiles?type=default');

    const stamp = `${Date.now()}`;
    const { product } = await admin<{ product: { variants: { id: string }[] } }>('/admin/products', {
      method: 'POST',
      body: {
        title: 'CRM history chair',
        handle: `crm-history-chair-${stamp}`,
        status: 'published',
        shipping_profile_id: shipping_profiles[0]!.id,
        options: [{ title: 'Material', values: ['Oiled oak'] }],
        variants: [{ title: 'Oiled oak', sku: `CRM-${stamp}`, manage_inventory: false, options: { Material: 'Oiled oak' }, prices: [{ currency_code: 'usd', amount: 1250 }] }],
        sales_channels: [{ id: channel.id }],
      },
    });
    variantId = product.variants[0]!.id;
    const { api_key } = await admin<{ api_key: { id: string; token: string } }>('/admin/api-keys', { method: 'POST', body: { title: `Payload CRM live test ${stamp}`, type: 'secret' } });
    secret = api_key;
  });

  after(async () => {
    if (secret.id !== '') await admin(`/admin/api-keys/${secret.id}/revoke`, { method: 'POST', body: {} });
  });

  it('shows each shopper their own order and none of another’s, with Medusa’s live total', async () => {
    const stamp = Date.now();
    const ada = await placeOrder(`ada.${stamp}@crm.atelier.test`);
    const bo = await placeOrder(`bo.${stamp}@crm.atelier.test`);
    assert.notEqual(ada.customerId, bo.customerId);

    const adaHistory = await readCommerceHistory(env(secret.token), ada.customerId);
    assert.equal(adaHistory.state, 'ok');
    if (adaHistory.state !== 'ok') return;
    assert.deepEqual(adaHistory.orders.map((o) => o.id), [ada.id]);
    const [order] = adaHistory.orders;
    assert.equal(order!.currencyCode, 'usd');
    assert.equal(typeof order!.displayId, 'number');
    assert.ok(order!.total !== null && order!.total >= 1250, 'the chair, plus any shipping Medusa priced');
    assert.deepEqual(adaHistory.returns, []);

    const boHistory = await readCommerceHistory(env(secret.token), bo.customerId);
    assert.equal(boHistory.state, 'ok');
    if (boHistory.state === 'ok') assert.deepEqual(boHistory.orders.map((o) => o.id), [bo.id]);
  });

  it('links real storefront sessions and shows only their own test orders in the mounted CRM', {
    skip: payloadDbUrl === undefined ? 'ATELIER_CRM_TEST_PAYLOAD_DATABASE_URL is not set' : false,
  }, async () => {
    const database = new URL(payloadDbUrl!);
    assertLocal(database.toString());
    assert.ok(['postgresql:', 'postgres:'].includes(database.protocol) && database.search === '' && /_test$/.test(database.pathname),
      'The joined CRM test requires a separate disposable Payload Postgres database ending in _test.');
    const medusaDbUrl = process.env.ATELIER_CRM_TEST_MEDUSA_DATABASE_URL;
    assert.ok(medusaDbUrl, 'Set ATELIER_CRM_TEST_MEDUSA_DATABASE_URL to the local Medusa fixture database.');
    const medusaDatabase = new URL(medusaDbUrl);
    assertLocal(medusaDatabase.toString());
    assert.ok(['postgresql:', 'postgres:'].includes(medusaDatabase.protocol) && medusaDatabase.search === '' && medusaDatabase.pathname.length > 1,
      'The joined CRM test requires the local Medusa Postgres fixture database URL.');
    assert.notEqual(decodeURIComponent(database.pathname), decodeURIComponent(medusaDatabase.pathname),
      'Payload must not share the Medusa database.');
    applyTestEnv();
    assert.equal(process.env.BETTER_AUTH_URL, TEST_ENV.BETTER_AUTH_URL);
    process.env.DATABASE_URL = database.toString();
    process.env.MEDUSA_BACKEND_URL = new URL(url).origin;
    process.env.MEDUSA_PUBLISHABLE_KEY = webKey;
    process.env.MEDUSA_ADMIN_API_KEY = secret.token;

    const { handlePayloadRequest } = await import('../handler.ts');
    const { getPayload } = await import('payload');
    const { default: config } = await import('../payload.config.ts');
    const payload = await getPayload({ config });
    const { migrations } = await import('../migrations/index.ts');
    const { hostname, port, origin } = new URL(TEST_ENV.BETTER_AUTH_URL);
    const server = createServer(async (incoming, outgoing) => {
      try {
        const chunks: Buffer[] = [];
        for await (const chunk of incoming) chunks.push(Buffer.from(chunk));
        const request = new Request(new URL(incoming.url!, origin), {
          method: incoming.method,
          headers: new Headers(Object.entries(incoming.headersDistinct).flatMap(([name, values]) => (values ?? []).map((value): [string, string] => [name, value]))),
          ...(chunks.length ? { body: Buffer.concat(chunks) } : {}),
        });
        const response = await handlePayloadRequest(request);
        outgoing.statusCode = response.status;
        response.headers.forEach((value, name) => {
          if (name !== 'set-cookie') outgoing.setHeader(name, value);
        });
        outgoing.setHeader('set-cookie', response.headers.getSetCookie());
        outgoing.end(Buffer.from(await response.arrayBuffer()));
      } catch {
        outgoing.writeHead(500).end();
      }
    });
    const start = () => new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(Number(port), hostname, resolve);
    });
    const request = async (path: string, jar: Map<string, string>, body?: unknown, method = body === undefined ? 'GET' : 'POST') => {
      const response = await fetch(origin + '/payload-api' + path, {
        method,
        redirect: 'error',
        headers: { origin, cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; '), ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      for (const cookie of response.headers.getSetCookie()) {
        const pair = cookie.split(';')[0]!;
        const split = pair.indexOf('=');
        jar.set(pair.slice(0, split), pair.slice(split + 1));
      }
      return response;
    };
    const account = async (name: string, email: string, role: 'customer' | 'admin' | 'sales-rep') => {
      const jar = new Map<string, string>();
      const signUp = await request('/auth/sign-up/email', jar, { name, email, password: 'throwaway test password only' });
      assert.equal(signUp.status, 200, await signUp.text());
      const me = await request('/users/me', jar);
      assert.equal(me.status, 200);
      const { user } = (await me.json()) as { user: { id: number } };
      if (role !== 'customer') await payload.update({ collection: 'users', id: user.id, data: { role }, overrideAccess: true });
      return { ...user, jar, email };
    };
    const exchange = async (jar: Map<string, string>) => {
      const answer = await request('/auth/token', jar);
      assert.equal(answer.status, 200);
      const { token } = (await answer.json()) as { token: string };
      assert.ok(token);
      return store<{ token: string; customer_id: string }>('/store/identity/session', { body: { token } });
    };

    try {
      await payload.db.migrate({ migrations: migrations as never });
      await start();
      const stamp = Date.now();
      const ada = await account('Ada CRM', `ada.${stamp}@joined.atelier.test`, 'customer');
      const bo = await account('Bo CRM', `bo.${stamp}@joined.atelier.test`, 'customer');
      const admin = await account('Admin CRM', `admin.${stamp}@joined.atelier.test`, 'admin');
      const advisor = await account('Advisor CRM', `advisor.${stamp}@joined.atelier.test`, 'sales-rep');
      const adaSession = await exchange(ada.jar);
      const boSession = await exchange(bo.jar);
      assert.equal((await request('/users/medusa-link', ada.jar, { token: boSession.token })).status, 403);
      assert.equal((await request('/users/medusa-link', ada.jar, { token: adaSession.token })).status, 200);
      assert.equal((await request('/users/medusa-link', bo.jar, { token: boSession.token })).status, 200);
      assert.equal((await request(`/users/${ada.id}/crm`, admin.jar, { advisor: advisor.id }, 'PATCH')).status, 200);
      const adaOrder = await placeOrder(ada.email, adaSession.token);
      const boOrder = await placeOrder(bo.email, boSession.token);
      assert.equal(adaOrder.customerId, adaSession.customer_id);
      assert.equal(boOrder.customerId, boSession.customer_id);
      assert.notEqual(adaOrder.id, boOrder.id);

      const recordResult = await request(`/users/${ada.id}/crm`, advisor.jar);
      assert.equal(recordResult.status, 200);
      assert.ok(recordResult.headers.get('cache-control')?.split(',').some((directive) => directive.trim() === 'no-store'));
      const record = (await recordResult.json()) as import('./endpoints.ts').CrmProfileResponse;
      assert.equal(record.customer.medusaCustomerId, adaOrder.customerId);
      assert.equal(record.commerce.state, 'ok');
      if (record.commerce.state !== 'ok') return;
      assert.deepEqual(record.commerce.orders.map((row) => row.id), [adaOrder.id]);
      assert.ok((record.commerce.orders[0]?.total ?? 0) >= 1250);
      assert.equal((await request(`/users/${bo.id}/crm`, advisor.jar)).status, 404);
      assert.equal((await request(`/users/${ada.id}/crm`, ada.jar)).status, 403);
    } finally {
      if (server.listening) {
        server.closeAllConnections();
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
      await payload.destroy();
    }
  });

  it('reports a refused key as unavailable without naming the customer', async () => {
    const messages: string[] = [];
    const history = await readCommerceHistory(env('sk_not_a_real_key'), 'cus_01LIVECHECK', { onError: (m) => messages.push(m) });
    assert.deepEqual(history, { state: 'unavailable', message: 'The store refused the history request.' });
    assert.equal(messages.length, 1);
    assert.ok(!messages[0]!.includes('cus_01LIVECHECK'), messages[0]);
  });
});
