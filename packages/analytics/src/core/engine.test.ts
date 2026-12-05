import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createEngine, isOpaqueUserId } from './engine.ts';
import { createFakeDriver } from './fake-driver.test-util.ts';

const setup = (replay = true) => {
  const fake = createFakeDriver();
  const warnings: string[] = [];
  const engine = createEngine(fake.driver, { superProperties: { app_env: 'development' }, replay, warn: (m) => void warnings.push(m) });
  return { ...fake, engine, warnings };
};

test('registers super-properties on start and after reset', () => {
  const { engine, named } = setup();
  engine.reset();
  assert.equal(named('register').length, 2);
});

test('sends registry events with only declared properties', () => {
  const { engine, named, warnings } = setup();
  assert.equal(engine.capture('product_viewed', { product_slug: 'oak-bench', email: 'a@b.co', extra: 1 }), true);
  assert.deepEqual(named('capture'), [['capture', 'product_viewed', { product_slug: 'oak-bench' }]]);
  assert.match(warnings[0] ?? '', /dropped undeclared/);
});

test('refuses unknown events, server-only events and missing required properties', () => {
  const { engine, named } = setup();
  assert.equal(engine.capture('made_up'), false);
  assert.equal(engine.capture('purchase_completed', { order_id: 'o', revenue_minor: 1, currency: 'USD', item_count: 1, provider: 'stripe' }), false);
  assert.equal(engine.capture('subscription_activated', {}), false);
  assert.equal(engine.capture('product_viewed', {}), false);
  assert.equal(engine.capture('product_variant_selected', { product_slug: 'a', variant_type: 'texture', variant_id: 'b' }), false);
  assert.equal(named('capture').length, 0);
});

test('search queries past the cap fail validation instead of being cut', () => {
  const { engine, named } = setup();
  assert.equal(engine.capture('product_searched', { query: 'q'.repeat(65), result_count: 0 }), false);
  assert.equal(engine.capture('product_searched', { query: 'linen sofa', result_count: 3 }), true);
  assert.equal(named('capture').length, 1);
});

test('search may report counts without providing raw query text', () => {
  const { engine, named } = setup();
  assert.equal(engine.capture('product_searched', { result_count: 0, surface: 'search_screen', filtered: true, engine: 'meilisearch' }), true);
  assert.deepEqual(named('capture'), [['capture', 'product_searched', { result_count: 0, surface: 'search_screen', filtered: true, engine: 'meilisearch' }]]);
});

test('identify takes an opaque id and refuses contact data', () => {
  assert.equal(isOpaqueUserId('usr_8fK2a91'), true);
  assert.equal(isOpaqueUserId('ada@example.com'), false);
  assert.equal(isOpaqueUserId('+12125550199'), false);
  assert.equal(isOpaqueUserId('has space'), false);
  const { engine, named } = setup();
  engine.identify('ada@example.com');
  engine.identify('usr_8fK2a91');
  assert.deepEqual(named('identify'), [['identify', 'usr_8fK2a91']]);
});

test('replay runs only when opted in, off sensitive routes and with no holds', () => {
  const { engine, named } = setup();
  engine.optIn();
  engine.route({ name: '/showroom', path: '/showroom' });
  engine.route({ name: '/checkout', path: '/checkout' });
  engine.route({ name: '/orders/[id]', path: '/orders/42' });
  engine.route({ name: '/(tabs)/shop', path: '/shop' });
  engine.setSensitiveHolds(1);
  engine.setSensitiveHolds(0);
  engine.optOut();
  assert.deepEqual(
    named('setReplay').map((call) => call[1]),
    [true, true, false, false, true, false, true, false],
  );
});

test('replaySensitive reports sensitive routes and held screens for the snapshot filter', () => {
  const { engine } = setup();
  engine.route({ name: '/shop', path: '/shop' });
  assert.equal(engine.replaySensitive(), false);
  engine.route({ name: '/account/sign-in', path: '/account/sign-in' });
  assert.equal(engine.replaySensitive(), true);
  engine.route({ name: '/shop', path: '/shop' });
  engine.setSensitiveHolds(1);
  assert.equal(engine.replaySensitive(), true);
  engine.setSensitiveHolds(0);
  assert.equal(engine.replaySensitive(), false);
});

test('replay stays off where the platform has none', () => {
  const { engine, named } = setup(false);
  engine.optIn();
  engine.route({ name: '/shop', path: '/shop' });
  assert.ok(named('setReplay').every((call) => call[1] === false));
});

test('web page views carry a scrubbed URL and landing campaign params once', () => {
  const { engine, named } = setup();
  engine.route({ name: '/shop', path: '/shop', url: 'https://shop.example/shop?utm_source=ig&utm_campaign=fall&email=a%40b.co' });
  engine.route({ name: '/showroom', path: '/showroom', url: 'https://shop.example/showroom?utm_source=other' });
  const views = named('capture');
  assert.deepEqual(views[0], [
    'capture',
    '$pageview',
    { $current_url: 'https://shop.example/shop?utm_source=ig&utm_campaign=fall', $pathname: '/shop', route: '/shop', utm_source: 'ig', utm_campaign: 'fall' },
  ]);
  assert.deepEqual(views[1], ['capture', '$pageview', { $current_url: 'https://shop.example/showroom?utm_source=other', $pathname: '/showroom', route: '/showroom' }]);
  assert.deepEqual(named('registerForSession'), [['registerForSession', { utm_source: 'ig', utm_campaign: 'fall' }]]);
});

test('native screen views use the route name and path', () => {
  const { engine, named } = setup(false);
  engine.route({ name: '/products/[slug]', path: '/products/oak' });
  assert.deepEqual(named('screen'), [['screen', '/products/[slug]', { path: '/products/oak' }]]);
});
