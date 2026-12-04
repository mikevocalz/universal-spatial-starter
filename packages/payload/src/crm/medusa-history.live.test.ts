// The CRM's order history reader (medusa-history.ts) against a real, locally
// booted apps/medusa: no fake Medusa. It runs when ATELIER_MEDUSA_TEST_URL
// names a local Medusa that `pnpm --filter medusa seed` has set up, and skips
// otherwise. CI's `medusa` job boots one and runs this file next to
// packages/commerce's live test (.github/workflows/ci.yml).
//
//   ATELIER_MEDUSA_TEST_URL             http://localhost:9000 (local hosts only)
//   ATELIER_MEDUSA_TEST_ADMIN_EMAIL     an admin made with `medusa user -e ... -p ...`
//   ATELIER_MEDUSA_TEST_ADMIN_PASSWORD
//
// Two shoppers each place a test order through the Store API, paid on
// Medusa's system provider (no Stripe). The test then makes a secret API key,
// the one Payload's server holds as MEDUSA_ADMIN_API_KEY, and reads each
// shopper's history with the same `readCommerceHistory` the CRM profile
// calls: each sees only their own order. The key is revoked at the end.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { readCommerceHistory } from './medusa-history.ts';

const baseUrl = process.env.ATELIER_MEDUSA_TEST_URL;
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
  async function placeOrder(email: string): Promise<{ id: string; customerId: string }> {
    const { cart } = await store<{ cart: { id: string } }>('/store/carts', { body: { region_id: regionId, email } });
    await store(`/store/carts/${cart.id}/line-items`, { body: { variant_id: variantId, quantity: 1 } });
    await store(`/store/carts/${cart.id}`, { body: { shipping_address: ADDRESS } });
    const { shipping_options } = await store<{ shipping_options: { id: string; name: string }[] }>(`/store/shipping-options?cart_id=${cart.id}`, { method: 'GET' });
    const parcel = shipping_options.find((o) => o.name === PARCEL) ?? assert.fail('the seed’s Parcel option is offered');
    await store(`/store/carts/${cart.id}/shipping-methods`, { body: { option_id: parcel.id } });
    const { payment_collection } = await store<{ payment_collection: { id: string } }>('/store/payment-collections', { body: { cart_id: cart.id } });
    await store(`/store/payment-collections/${payment_collection.id}/payment-sessions`, { body: { provider_id: SYSTEM_PROVIDER_ID } });
    const done = await store<{ type: string; order?: { id: string } }>(`/store/carts/${cart.id}/complete`, { body: {} });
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

  it('reports a refused key as unavailable without naming the customer', async () => {
    const messages: string[] = [];
    const history = await readCommerceHistory(env('sk_not_a_real_key'), 'cus_01LIVECHECK', { onError: (m) => messages.push(m) });
    assert.deepEqual(history, { state: 'unavailable', message: 'The store refused the history request.' });
    assert.equal(messages.length, 1);
    assert.ok(!messages[0]!.includes('cus_01LIVECHECK'), messages[0]);
  });
});
