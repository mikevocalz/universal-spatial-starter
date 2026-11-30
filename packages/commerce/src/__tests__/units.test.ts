import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCommerce } from '../create.ts';
import { readCommerceEnv } from '../env.ts';
import { fromMajorUnits, minorUnitDigits, money } from '../money.ts';
import { pollOrderStatus } from '../poll.ts';
import { readStripePublishableKey } from '../stripe-key.ts';
import type { CommerceProvider, OrderStatus } from '../types.ts';
import { CommerceError } from '../errors.ts';
import { createFakeMedusa } from './fake-medusa.ts';

test('money: minor units per currency', () => {
  assert.equal(minorUnitDigits('usd'), 2);
  assert.equal(minorUnitDigits('JPY'), 0);
  assert.equal(minorUnitDigits('KWD'), 3);
  assert.deepEqual(fromMajorUnits(19.99, 'usd'), { amount: 1999, currency: 'USD' });
  assert.deepEqual(fromMajorUnits('1.005', 'kwd'), { amount: 1005, currency: 'KWD' });
  assert.deepEqual(fromMajorUnits(-2.5, 'eur'), { amount: -250, currency: 'EUR' });
  assert.throws(() => money(1.5, 'USD'), { code: 'backend' });
  assert.throws(() => fromMajorUnits(Number.NaN, 'USD'), { code: 'backend' });
});

test('env: both Medusa values, neither, or an error', () => {
  assert.equal(readCommerceEnv({}).kind, 'unconfigured');
  assert.equal(readCommerceEnv({ MEDUSA_BACKEND_URL: '  ', MEDUSA_PUBLISHABLE_KEY: '' }).kind, 'unconfigured');
  assert.equal(readCommerceEnv({ MEDUSA_BACKEND_URL: 'https://shop.example.com' }).kind, 'invalid');
  assert.equal(readCommerceEnv({ MEDUSA_BACKEND_URL: 'http://shop.example.com', MEDUSA_PUBLISHABLE_KEY: 'pk_x' }).kind, 'invalid');
  assert.equal(readCommerceEnv({ MEDUSA_BACKEND_URL: 'https://u:p@shop.example.com', MEDUSA_PUBLISHABLE_KEY: 'pk_x' }).kind, 'invalid');
  assert.equal(readCommerceEnv({ MEDUSA_BACKEND_URL: 'https://shop.example.com', MEDUSA_PUBLISHABLE_KEY: 'sk_x' }).kind, 'invalid');
  assert.deepEqual(readCommerceEnv({ MEDUSA_BACKEND_URL: 'https://shop.example.com/', MEDUSA_PUBLISHABLE_KEY: 'pk_x', MEDUSA_REGION_ID: 'reg_1' }), {
    kind: 'medusa',
    backendUrl: 'https://shop.example.com',
    publishableKey: 'pk_x',
    regionId: 'reg_1',
  });
  assert.equal(readCommerceEnv({ MEDUSA_BACKEND_URL: 'http://localhost:9000', MEDUSA_PUBLISHABLE_KEY: 'pk_x' }).kind, 'medusa');
});

test('stripe key: test keys only unless live is allowed; secret keys never', () => {
  assert.equal(readStripePublishableKey(undefined).kind, 'unconfigured');
  // Made-up keys, built in parts so no key-shaped literal sits in the source.
  assert.equal(readStripePublishableKey('pk_' + 'test_abc').kind, 'ready');
  assert.equal(readStripePublishableKey('pk_' + 'live_abc').kind, 'invalid');
  assert.equal(readStripePublishableKey('pk_' + 'live_abc', { allowLive: true }).kind, 'ready');
  assert.equal(readStripePublishableKey('sk_' + 'test_abc').kind, 'invalid');
  assert.equal(readStripePublishableKey('rk_' + 'live_abc', { allowLive: true }).kind, 'invalid');
  assert.equal(readStripePublishableKey('nope').kind, 'invalid');
});

test('createCommerce: no config is a labelled demo store; half a config is an error, not demo data', async () => {
  const demo = createCommerce(readCommerceEnv({}));
  assert.equal(demo.mode, 'demo');
  assert.equal(demo.state().status, 'unconfigured');
  assert.match(demo.state().reason ?? '', /Demo mode/);
  assert.ok((await demo.listProducts()).products.length > 0);
  const broken = createCommerce(readCommerceEnv({ MEDUSA_PUBLISHABLE_KEY: 'pk_x' }));
  assert.equal(broken.state().status, 'error');
  await assert.rejects(broken.listProducts(), { code: 'unconfigured' });
});

test('createCommerce: backend and network failures reach onError with no payload; input errors do not', async () => {
  const seen: { readonly method: string; readonly code: string }[] = [];
  const fake = createFakeMedusa();
  const provider = createCommerce(readCommerceEnv({ MEDUSA_BACKEND_URL: 'http://localhost:9000', MEDUSA_PUBLISHABLE_KEY: 'pk_x' }), {
    loadSdk: async () => fake.sdk,
    onError: (_domain, _error, context) => seen.push(context),
  });
  await assert.rejects(provider.getQuote('bad id'), { code: 'invalid_input' });
  await assert.rejects(provider.getQuote('cart_missing'), { code: 'not_found' });
  assert.equal(seen.length, 0);
  const offline = createCommerce(readCommerceEnv({ MEDUSA_BACKEND_URL: 'http://localhost:9000', MEDUSA_PUBLISHABLE_KEY: 'pk_x' }), {
    loadSdk: () => Promise.reject(new TypeError('fetch failed')),
    onError: (_domain, _error, context) => seen.push(context),
  });
  await assert.rejects(offline.listProducts(), { code: 'network' });
  assert.deepEqual(seen, [{ method: 'listProducts', code: 'network' }]);
});

function scripted(answers: (OrderStatus | Error)[]): CommerceProvider & { calls: string[] } {
  const calls: string[] = [];
  const next = async (name: string) => {
    calls.push(name);
    const answer = answers.shift();
    if (answer === undefined) throw new Error('no more answers');
    if (answer instanceof Error) throw answer;
    return answer;
  };
  return { calls, completeCheckout: () => next('complete'), getOrderStatus: () => next('order') } as unknown as CommerceProvider & { calls: string[] };
}

const status = (state: OrderStatus['state'], orderId: string | null = null): OrderStatus => ({ orderId, displayId: null, cartId: 'cart_1', state, total: null });
const clock = () => {
  let t = 0;
  return { now: () => t, sleep: async (ms: number) => void (t += ms) };
};

test('poll: completes, then follows the order until the backend says paid', async () => {
  const provider = scripted([status('payment_failed'), new CommerceError('conflict', 'busy', { status: 409 }), status('pending_payment', 'order_1'), status('paid', 'order_1')]);
  const result = await pollOrderStatus(provider, 'cart_1', clock());
  assert.equal(result.status.state, 'paid');
  assert.equal(result.timedOut, false);
  assert.deepEqual(provider.calls, ['complete', 'complete', 'complete', 'order']);
});

test('poll: requires_action ends the poll before an order exists', async () => {
  const result = await pollOrderStatus(scripted([status('requires_action')]), 'cart_1', clock());
  assert.equal(result.status.state, 'requires_action');
});

test('poll: never reports paid on its own; the deadline answers the last status', async () => {
  const answers = Array.from({ length: 50 }, () => status('pending_payment', 'order_1'));
  const result = await pollOrderStatus(scripted(answers), 'cart_1', { ...clock(), timeoutMs: 10_000 });
  assert.equal(result.timedOut, true);
  assert.equal(result.status.state, 'pending_payment');
});

test('poll: input errors stop at once; abort stops the loop', async () => {
  await assert.rejects(pollOrderStatus(scripted([new CommerceError('not_found', 'gone')]), 'cart_1', clock()), { code: 'not_found' });
  const controller = new AbortController();
  controller.abort(new Error('left the screen'));
  await assert.rejects(pollOrderStatus(scripted([status('pending_payment')]), 'cart_1', { signal: controller.signal }), /left the screen/);
});
