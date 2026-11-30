import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMedusaCommerce, MEDUSA_STRIPE_PROVIDER_ID } from '../medusa.ts';
import { runCommerceContract } from './contract.ts';
import { createFakeMedusa } from './fake-medusa.ts';

// A made-up bearer value, built in parts so no token-shaped literal sits in the source.
const FAKE_TOKEN = ['fake', 'session', 'token'].join('.');
const noLoad = () => Promise.reject(new Error('the SDK must not be imported when a client is passed'));

function adapter(options: { token?: string | null; currency?: string } = {}) {
  const fake = createFakeMedusa(options.currency);
  const provider = createMedusaCommerce(
    { backendUrl: 'http://localhost:9000', publishableKey: 'pk_fake', sdk: fake.sdk, getAuthToken: () => options.token ?? null },
    noLoad,
  );
  return { fake, provider };
}

const ADDRESS = { firstName: 'Test', lastName: 'Buyer', address1: '1 Example Street', city: 'Springfield', province: 'NY', postalCode: '10001', countryCode: 'US' };

runCommerceContract('medusa (fake backend)', () => {
  const { fake, provider } = adapter();
  return { provider, variantA: 'variant_fake_a', variantB: 'variant_fake_b', settle: (cartId, outcome) => fake.settle(cartId, outcome) };
});

test('medusa: major-unit amounts become minor units without float drift', async () => {
  const { provider } = adapter();
  const page = await provider.listProducts();
  const [a, b] = page.products[0]!.variants;
  assert.deepEqual(a!.price, { amount: 3495, currency: 'USD' });
  // 0.1 + 0.2 is 0.30000000000000004 in floating point.
  assert.deepEqual(b!.price, { amount: 30, currency: 'USD' });
  const quote = await provider.createCart([{ variantId: 'variant_fake_a', quantity: 3 }]);
  assert.deepEqual(quote.subtotal, { amount: 10_485, currency: 'USD' });
  assert.equal(quote.tax, null, 'no address yet, so no tax figure');
  assert.equal(quote.shipping, null);
});

test('medusa: the quote shows tax once Medusa holds an address, before a shipping method', async () => {
  const { fake, provider } = adapter();
  const quote = await provider.createCart([{ variantId: 'variant_fake_a', quantity: 1 }]);
  assert.equal(quote.tax, null);
  // An address set outside the adapter, or a checkout that stopped before
  // its shipping method: the adapter must ask Medusa for the address to see it.
  await fake.sdk.store.cart.update(quote.cartId, { shipping_address: { country_code: 'us' } } as never, undefined as never);
  const withAddress = await provider.getQuote(quote.cartId);
  assert.notEqual(withAddress.tax, null);
  assert.equal(withAddress.shipping, null);
});

test('medusa: zero-decimal currencies keep their amount', async () => {
  const fake = createFakeMedusa('jpy');
  const provider = createMedusaCommerce({ backendUrl: 'http://localhost:9000', publishableKey: 'pk_fake', sdk: fake.sdk }, noLoad);
  const page = await provider.listProducts();
  assert.deepEqual(page.products[0]!.variants[0]!.price, { amount: 35, currency: 'JPY' });
});

test('medusa: line requests carry a variant and a quantity, never a price', async () => {
  const { fake, provider } = adapter();
  const quote = await provider.createCart([{ variantId: 'variant_fake_a', quantity: 1 }]);
  await provider.setLines(quote.cartId, [
    { variantId: 'variant_fake_a', quantity: 2 },
    { variantId: 'variant_fake_b', quantity: 1 },
  ]);
  const bodies = fake.calls.filter((c) => c.method === 'cart.createLineItem' || c.method === 'cart.updateLineItem').map((c) => c.args.at(-1));
  assert.ok(bodies.length >= 3);
  for (const body of bodies) {
    for (const key of Object.keys(body as object)) assert.ok(['variant_id', 'quantity'].includes(key), `unexpected key ${key}`);
  }
});

test('medusa: the session token is sent as a bearer header on every call', async () => {
  const { fake, provider } = adapter({ token: FAKE_TOKEN });
  await provider.createCart([{ variantId: 'variant_fake_a', quantity: 1 }]);
  assert.ok(fake.calls.length > 0);
  for (const call of fake.calls) assert.equal(call.headers?.authorization, `Bearer ${FAKE_TOKEN}`);
  const guest = adapter();
  await guest.provider.listProducts();
  assert.equal(guest.fake.calls[0]?.headers?.authorization, undefined);
});

test('medusa: checkout opens a Stripe session through Medusa and returns only what the client needs', async () => {
  const { fake, provider } = adapter();
  const quote = await provider.createCart([{ variantId: 'variant_fake_a', quantity: 2 }]);
  const session = await provider.startCheckout({ cartId: quote.cartId, email: 'buyer@example.com', shippingAddress: ADDRESS, shippingOptionId: 'so_fake_ground' });
  assert.equal(session.payment.provider, 'stripe');
  assert.ok(session.payment.provider === 'stripe' && session.payment.clientSecret.startsWith('pi_fake_123' + '_secret'));
  // 69.90 + 12.50 shipping + 8% of 69.90 tax (5.59) = 87.99
  assert.deepEqual(session.payment.amount, { amount: 8799, currency: 'USD' });
  assert.deepEqual(session.quote.tax, { amount: 559, currency: 'USD' });
  const initiate = fake.calls.find((c) => c.method === 'payment.initiatePaymentSession');
  assert.deepEqual(initiate?.args[1], { provider_id: MEDUSA_STRIPE_PROVIDER_ID });
  const update = fake.calls.find((c) => c.method === 'cart.update');
  assert.equal((update?.args[1] as { shipping_address: { country_code: string } }).shipping_address.country_code, 'us');
});

test('medusa: completion maps "requires more" and authorization failures, and order payment status', async () => {
  const { fake, provider } = adapter();
  const quote = await provider.createCart([{ variantId: 'variant_fake_a', quantity: 1 }]);
  await provider.startCheckout({ cartId: quote.cartId, email: 'buyer@example.com', shippingAddress: ADDRESS, shippingOptionId: 'so_fake_ground' });
  fake.settle(quote.cartId, 'requires_action');
  assert.equal((await provider.completeCheckout(quote.cartId)).state, 'requires_action');
  fake.settle(quote.cartId, 'failed');
  const failed = await provider.completeCheckout(quote.cartId);
  assert.equal(failed.state, 'payment_failed');
  assert.equal(failed.message, 'Payment authorization failed');
  fake.settle(quote.cartId, 'succeeded');
  const order = await provider.completeCheckout(quote.cartId);
  assert.equal(order.state, 'paid');
  assert.ok(fake.calls.some((call) => call.method === `fetch GET /store/carts/${quote.cartId}/checkout-status`));
  assert.ok(!fake.calls.some((call) => call.method === 'order.retrieve'), 'checkout never uses the signed-in order route');
  assert.deepEqual({ ...await provider.getOrderStatus(order.orderId!, quote.cartId), cartId: quote.cartId }, order);
  await assert.rejects(provider.getOrderStatus('order_other', quote.cartId), { code: 'not_found' });
  const otherCart = await provider.createCart();
  await assert.rejects(provider.getOrderStatus(order.orderId!, otherCart.cartId), { code: 'not_found' });
  for (const [status, state] of [
    ['captured', 'paid'],
    // Authorized in full, captured in part (a split shipment): paid.
    ['partially_captured', 'paid'],
    // Only part of the total is authorized: not paid yet.
    ['partially_authorized', 'pending_payment'],
    ['partially_refunded', 'partially_refunded'],
    ['refunded', 'refunded'],
    ['canceled', 'canceled'],
    ['not_paid', 'pending_payment'],
    ['awaiting', 'pending_payment'],
    ['requires_action', 'requires_action'],
  ] as const) {
    fake.setPaymentStatus(order.orderId!, status);
    assert.equal((await provider.getOrderStatus(order.orderId!)).state, state, status);
  }
});

test('medusa: a return request sends no price and no receive_now', async () => {
  const { fake, provider } = adapter();
  const quote = await provider.createCart([{ variantId: 'variant_fake_a', quantity: 1 }]);
  await provider.startCheckout({ cartId: quote.cartId, email: 'buyer@example.com', shippingAddress: ADDRESS, shippingOptionId: 'so_fake_ground' });
  fake.settle(quote.cartId, 'succeeded');
  const order = await provider.completeCheckout(quote.cartId);
  await provider.requestRefund({ orderId: order.orderId!, lines: [{ lineId: quote.lines[0]!.id, quantity: 1 }], returnShippingOptionId: 'so_fake_ground', reasonId: 'rr_fake' });
  const body = fake.calls.find((c) => c.method === 'fetch POST /store/returns')?.args[0] as Record<string, unknown>;
  assert.deepEqual(body.return_shipping, { option_id: 'so_fake_ground' });
  assert.equal('receive_now' in body, false);
  assert.deepEqual(body.items, [{ id: quote.lines[0]!.id, quantity: 1, reason_id: 'rr_fake' }]);
});

test('medusa: HTTP failures become typed errors without the backend payload', async () => {
  const { provider } = adapter();
  await assert.rejects(provider.getQuote('cart_unknown'), { code: 'not_found', status: 404 });
  await assert.rejects(provider.createCart([{ variantId: 'variant_fake_a', quantity: 11 }]), { code: 'out_of_stock' });
  const failing = createMedusaCommerce({ backendUrl: 'http://localhost:9000', publishableKey: 'pk_fake' }, () => Promise.reject(new TypeError('fetch failed')));
  await assert.rejects(failing.listProducts(), { code: 'network' });
  const conflict = createMedusaCommerce(
    { backendUrl: 'http://localhost:9000', publishableKey: 'pk_fake' },
    async () => ({ store: { cart: { complete: () => Promise.reject(Object.assign(new Error('Cart is already being completed'), { status: 409 })) } } }) as never,
  );
  await assert.rejects(conflict.completeCheckout('cart_x'), { code: 'conflict' });
  const server = createMedusaCommerce(
    { backendUrl: 'http://localhost:9000', publishableKey: 'pk_fake' },
    async () => ({ store: { order: { retrieve: () => Promise.reject(Object.assign(new Error('boom: internal detail'), { status: 500 })) } } }) as never,
  );
  await assert.rejects(server.getOrderStatus('order_x'), (error: Error & { code?: string }) => error.code === 'backend' && !error.message.includes('internal detail'));
});

test('medusa: the SDK is loaded once, on first use', async () => {
  const fake = createFakeMedusa();
  let loads = 0;
  const provider = createMedusaCommerce({ backendUrl: 'http://localhost:9000', publishableKey: 'pk_fake' }, async () => {
    loads += 1;
    return fake.sdk;
  });
  assert.equal(loads, 0);
  await Promise.all([provider.listProducts(), provider.listProducts()]);
  assert.equal(loads, 1);
});

test('medusa: white-glove slots and holds go to apps/medusa\'s delivery-slot routes', async () => {
  const { fake, provider } = adapter({ token: FAKE_TOKEN });
  const quote = await provider.createCart([{ variantId: 'variant_fake_a', quantity: 1 }]);
  const before = await provider.getDeliverySlots(quote.cartId);
  assert.equal(before.available, false, 'no address yet, so no zone');
  if (!before.available) assert.match(before.reason, /New York City/);

  await provider.startCheckout({ cartId: quote.cartId, email: 'buyer@example.com', shippingAddress: ADDRESS, shippingOptionId: quote.shippingOptions[0]!.id });
  const offered = await provider.getDeliverySlots(quote.cartId);
  assert.ok(offered.available);
  assert.equal(offered.zoneName, 'New York City');
  assert.equal(offered.holdMinutes, 30);
  assert.equal(offered.hold, null);
  assert.deepEqual(offered.slots[0], { id: 'dwin_fake@2026-12-01', date: '2026-12-01', windowLabel: '8 to 12', startHour: 8, endHour: 12, remaining: 4 });

  const hold = await provider.holdDeliverySlot(quote.cartId, 'dwin_fake@2026-12-01');
  assert.deepEqual(hold, { slotId: 'dwin_fake@2026-12-01', status: 'held', expiresAt: '2026-12-01T13:30:00.000Z' });
  const after = await provider.getDeliverySlots(quote.cartId);
  assert.ok(after.available);
  assert.deepEqual(after.hold, hold);

  const post = fake.calls.find((c) => c.method === `fetch POST /store/carts/${quote.cartId}/delivery-slot`);
  assert.deepEqual(post?.args, [{ slot_id: 'dwin_fake@2026-12-01' }], 'the hold sends the slot id and nothing else');
  assert.equal(post?.headers?.authorization, `Bearer ${FAKE_TOKEN}`);

  // Medusa refuses a full slot; a malformed id never leaves the adapter.
  await assert.rejects(provider.holdDeliverySlot(quote.cartId, 'dwin_fake@2026-12-02'), (e: { code?: string }) => e.code === 'invalid_input');
  const sent = fake.calls.length;
  for (const bad of ['dwin_fake', 'dwin_fake@tomorrow', '../x@2026-12-01', 'a@2026-12-01/../../admin']) {
    await assert.rejects(provider.holdDeliverySlot(quote.cartId, bad), (e: { code?: string }) => e.code === 'invalid_input', bad);
  }
  assert.equal(fake.calls.length, sent);
});
