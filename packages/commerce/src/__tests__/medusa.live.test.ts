// The Medusa adapter against a real, locally booted apps/medusa: no fake SDK.
// It runs when ATELIER_MEDUSA_TEST_URL names a local Medusa that
// `pnpm --filter medusa seed` has set up, and skips otherwise. CI's `medusa`
// job boots one and runs this file (.github/workflows/ci.yml).
//
//   ATELIER_MEDUSA_TEST_URL             http://localhost:9000 (local hosts only)
//   ATELIER_MEDUSA_TEST_ADMIN_EMAIL     an admin made with `medusa user -e ... -p ...`
//   ATELIER_MEDUSA_TEST_ADMIN_PASSWORD
//
// The admin API makes one product priced $1,250.00 with 3 in stock, sold on
// the web channel. Everything after that goes through @acme/commerce, except
// the payment session: the adapter opens only Stripe sessions, and this test
// never calls Stripe, so the session is opened on Medusa's system provider
// (pp_system_default) through the Store API. The test refuses to run when the
// region offers Stripe, so no PaymentIntent is ever created. The white-glove
// leg uses M4's seed: its New York City zone and delivery slots.
import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { createCommerce } from '../create.ts';
import { readCommerceEnv } from '../env.ts';
import { isCommerceError } from '../errors.ts';
import { MEDUSA_STRIPE_PROVIDER_ID } from '../medusa.ts';
import { pollOrderStatus } from '../poll.ts';
import type { CommerceProvider } from '../types.ts';

const baseUrl = process.env.ATELIER_MEDUSA_TEST_URL;
const SYSTEM_PROVIDER_ID = 'pp_system_default';
// Names the seed gives them (apps/medusa/src/scripts/seed.ts, STORE).
const WEB_KEY_TITLE = 'ATELIER Web storefront';
const APP_KEY_TITLE = 'ATELIER App';
const WEB_CHANNEL = 'ATELIER Web';
const REGION = 'United States';
const PARCEL = 'Parcel';
const WHITE_GLOVE = 'White-glove delivery';
const ADDRESS = { firstName: 'Ada', lastName: 'Guest', address1: '1 Main Street', city: 'New York', province: 'NY', postalCode: '10001', countryCode: 'US' };

function assertLocal(url: string): void {
  const { hostname } = new URL(url);
  if (!['localhost', '127.0.0.1', '[::1]'].includes(hostname)) {
    throw new Error(`ATELIER_MEDUSA_TEST_URL must be a local Medusa (it creates products and orders); got host ${hostname}.`);
  }
}

describe('medusa adapter against a running apps/medusa', { skip: baseUrl === undefined ? 'ATELIER_MEDUSA_TEST_URL is not set' : false }, () => {
  const url = baseUrl ?? '';
  let adminToken = '';
  let webKey = '';
  let appKey = '';
  let regionId = '';
  let variantId = '';
  let handle = '';
  let commerce: CommerceProvider;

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
  const store = <T>(path: string, body: unknown) => http<T>(path, { method: 'POST', body, headers: { 'x-publishable-api-key': webKey } });
  const providerFor = (key: string) => createCommerce(readCommerceEnv({ MEDUSA_BACKEND_URL: url, MEDUSA_PUBLISHABLE_KEY: key, MEDUSA_REGION_ID: regionId }));

  before(async () => {
    assertLocal(url);
    const email = process.env.ATELIER_MEDUSA_TEST_ADMIN_EMAIL;
    const password = process.env.ATELIER_MEDUSA_TEST_ADMIN_PASSWORD;
    assert.ok(email && password, 'Set ATELIER_MEDUSA_TEST_ADMIN_EMAIL and ATELIER_MEDUSA_TEST_ADMIN_PASSWORD.');
    adminToken = (await http<{ token: string }>('/auth/user/emailpass', { method: 'POST', body: { email, password } })).token;

    const { api_keys } = await admin<{ api_keys: { title: string; token: string; revoked_at: string | null }[] }>('/admin/api-keys?type=publishable&fields=title,token,revoked_at');
    const key = (title: string) => api_keys.find((k) => k.title === title && k.revoked_at === null)?.token ?? assert.fail(`No publishable key "${title}": run the seed.`);
    webKey = key(WEB_KEY_TITLE);
    appKey = key(APP_KEY_TITLE);

    const { regions } = await admin<{ regions: { id: string; name: string; payment_providers: { id: string }[] }[] }>('/admin/regions?fields=id,name,*payment_providers');
    const region = regions.find((r) => r.name === REGION) ?? assert.fail(`No region "${REGION}": run the seed.`);
    regionId = region.id;
    const providers = region.payment_providers.map((p) => p.id);
    assert.ok(!providers.includes(MEDUSA_STRIPE_PROVIDER_ID), 'The region offers Stripe; this test never calls Stripe, so it runs only against a Medusa without STRIPE_API_KEY.');
    assert.ok(providers.includes(SYSTEM_PROVIDER_ID), 'The region must offer the system provider (local development seed).');

    const { sales_channels } = await admin<{ sales_channels: { id: string; name: string }[] }>('/admin/sales-channels?fields=id,name');
    const webChannel = sales_channels.find((c) => c.name === WEB_CHANNEL) ?? assert.fail(`No sales channel "${WEB_CHANNEL}".`);
    const { shipping_profiles } = await admin<{ shipping_profiles: { id: string }[] }>('/admin/shipping-profiles?type=default');
    const { stock_locations } = await admin<{ stock_locations: { id: string }[] }>('/admin/stock-locations?fields=id');

    const stamp = `${Date.now()}`;
    handle = `commerce-live-chair-${stamp}`;
    const { product } = await admin<{ product: { id: string; variants: { id: string }[] } }>('/admin/products', {
      method: 'POST',
      body: {
        title: 'Commerce live chair',
        handle,
        status: 'published',
        shipping_profile_id: shipping_profiles[0]!.id,
        options: [{ title: 'Material', values: ['Oiled oak'] }],
        // Medusa v2 amounts are in the currency's main unit: $1,250.00.
        variants: [{ title: 'Oiled oak', sku: `LIVE-${stamp}`, manage_inventory: true, options: { Material: 'Oiled oak' }, prices: [{ currency_code: 'usd', amount: 1250 }] }],
        sales_channels: [{ id: webChannel.id }],
      },
    });
    variantId = product.variants[0]!.id;
    const { variant } = await admin<{ variant: { inventory_items: { inventory_item_id: string }[] } }>(`/admin/products/${product.id}/variants/${variantId}?fields=*inventory_items`);
    await admin(`/admin/inventory-items/${variant.inventory_items[0]!.inventory_item_id}/location-levels`, {
      method: 'POST',
      body: { location_id: stock_locations[0]!.id, stocked_quantity: 3 },
    });

    commerce = providerFor(webKey);
  });

  it('reads the catalog in minor units, scoped to the key’s sales channel', async () => {
    assert.deepEqual(commerce.state(), { status: 'ready', mode: 'medusa' });
    const page = await commerce.listProducts({ search: 'Commerce live chair', limit: 100 });
    const listed = page.products.find((p) => p.handle === handle);
    assert.ok(listed, 'the new product is listed on the web channel');
    assert.deepEqual(listed.variants.map((v) => ({ id: v.id, price: v.price, inStock: v.inStock })), [{ id: variantId, price: { amount: 125_000, currency: 'USD' }, inStock: true }]);
    assert.deepEqual(await commerce.getProduct(handle), listed);
    // The app key is scoped to the app channel, which does not sell it.
    assert.equal(await providerFor(appKey).getProduct(handle), null);
  });

  it('prices a cart on the server, refuses more than the stock, and completes it into a paid order', async () => {
    let quote = await commerce.createCart([{ variantId, quantity: 1 }]);
    assert.equal(quote.currency, 'USD');
    assert.deepEqual(quote.lines.map((l) => [l.variantId, l.quantity, l.unitPrice.amount, l.subtotal.amount]), [[variantId, 1, 125_000, 125_000]]);
    assert.deepEqual(quote.total, { amount: 125_000, currency: 'USD' });
    // The seed's region has one country, so Medusa gives a new cart a shipping
    // address with that country at once, and its tax provider has already run.
    assert.deepEqual(quote.tax, { amount: 0, currency: 'USD' });
    const parcel = quote.shippingOptions.find((o) => o.name === PARCEL) ?? assert.fail('the seed’s Parcel option is offered');
    assert.deepEqual(parcel.amount, { amount: 0, currency: 'USD' });

    quote = await commerce.setLines(quote.cartId, [{ variantId, quantity: 2 }]);
    assert.deepEqual(quote.subtotal, { amount: 250_000, currency: 'USD' });
    await assert.rejects(commerce.setLines(quote.cartId, [{ variantId, quantity: 5 }]), (error) => isCommerceError(error) && error.code === 'out_of_stock');
    quote = await commerce.setLines(quote.cartId, [{ variantId, quantity: 1 }]);
    const { cartId } = quote;

    // startCheckout sets the email, address and shipping method through the
    // adapter, then asks for a Stripe session, which this region does not
    // offer: Medusa refuses before any call to Stripe.
    await assert.rejects(
      commerce.startCheckout({ cartId, email: 'guest@atelier.test', shippingAddress: ADDRESS, shippingOptionId: parcel.id }),
      (error) => isCommerceError(error) && error.code === 'invalid_input',
    );
    quote = await commerce.getQuote(cartId);
    assert.equal(quote.selectedShippingOptionId, parcel.id);
    assert.deepEqual(quote.shipping, { amount: 0, currency: 'USD' });
    assert.deepEqual(quote.tax, { amount: 0, currency: 'USD' }, 'Medusa’s tax provider has run (no US rates are set in M0)');
    assert.deepEqual(quote.total, { amount: 125_000, currency: 'USD' });

    const { payment_collection } = await store<{ payment_collection: { id: string } }>('/store/payment-collections', { cart_id: cartId });
    await store(`/store/payment-collections/${payment_collection.id}/payment-sessions`, { provider_id: SYSTEM_PROVIDER_ID });

    const order = await commerce.completeCheckout(cartId);
    assert.equal(order.state, 'paid', 'the system provider authorizes, which the adapter reads as paid');
    assert.ok(order.orderId);
    assert.deepEqual(order.total, { amount: 125_000, currency: 'USD' });
    // Guest checkout can use its original cart, but does not unlock the
    // normal signed-in order route or provide an order lookup credential.
    await assert.rejects(commerce.getOrderStatus(order.orderId), { code: 'unauthorized' });
    const status = await commerce.getOrderStatus(order.orderId, cartId);
    assert.deepEqual({ ...status, cartId }, order);

    // The confirmation screen's loop: completing again is harmless and settles at once.
    const polled = await pollOrderStatus(commerce, cartId, { intervalMs: 10, timeoutMs: 5_000 });
    assert.equal(polled.timedOut, false);
    assert.equal(polled.status.orderId, order.orderId);
    assert.equal(polled.status.state, 'paid');

    await assert.rejects(commerce.setLines(cartId, [{ variantId, quantity: 2 }]), (error) => isCommerceError(error) && error.code === 'conflict');
  });

  it('completes a white-glove order only with a held delivery slot', async () => {
    const quote = await commerce.createCart([{ variantId, quantity: 1 }]);
    const { cartId } = quote;
    const whiteGlove = quote.shippingOptions.find((o) => o.name === WHITE_GLOVE) ?? assert.fail('the seed’s white-glove option is offered');
    assert.deepEqual(whiteGlove.amount, { amount: 25_000, currency: 'USD' });

    // Sets the New York City address and the white-glove method, then stops
    // at the Stripe session as the parcel leg does.
    await assert.rejects(
      commerce.startCheckout({ cartId, email: 'guest@atelier.test', shippingAddress: ADDRESS, shippingOptionId: whiteGlove.id }),
      (error) => isCommerceError(error) && error.code === 'invalid_input',
    );
    const offered = await commerce.getDeliverySlots(cartId);
    assert.ok(offered.available, 'ZIP 10001 is in the seed’s zone');
    assert.equal(offered.hold, null);
    const slot = offered.slots.find((s) => s.remaining > 0) ?? assert.fail('the seed’s zone has an open slot');

    const { payment_collection } = await store<{ payment_collection: { id: string } }>('/store/payment-collections', { cart_id: cartId });
    await store(`/store/payment-collections/${payment_collection.id}/payment-sessions`, { provider_id: SYSTEM_PROVIDER_ID });
    await assert.rejects(commerce.completeCheckout(cartId), (error) => isCommerceError(error) && /delivery slot/i.test(error.message), 'no hold, no order');

    const hold = await commerce.holdDeliverySlot(cartId, slot.id);
    assert.equal(hold.slotId, slot.id);
    assert.equal(hold.status, 'held');
    assert.ok(hold.expiresAt !== null && Date.parse(hold.expiresAt) > Date.now());
    assert.deepEqual((await commerce.getDeliverySlots(cartId)).hold, hold);

    const order = await commerce.completeCheckout(cartId);
    assert.equal(order.state, 'paid');
    assert.deepEqual(order.total, { amount: 150_000, currency: 'USD' }, 'the chair and the $250 white-glove delivery, no tax in M0');
  });
});
