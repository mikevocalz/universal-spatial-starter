import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sensitiveReason } from '@acme/analytics';
import { NAV_REGISTRY } from './registry.ts';

// Every screen that shows credentials, account details, payment, a room or a camera
// must stop session replay. Walking the registry means a new screen under one of these
// trees can't ship with replay on by accident.
const MUST_BE_SENSITIVE = [
  /^\/account(\/|$)/,
  /^\/checkout(\/|$)/,
  /^\/studio-plus(\/|$)/,
  /^\/gift-cards(\/|$)/,
  /^\/orders(\/|$)/,
  /^\/returns(\/|$)/,
  /^\/find-order$/,
  /^\/settings(\/|$)/,
  /^\/inbox(\/|$)/,
  /^\/quotes(\/|$)/,
  /^\/consultations(\/|$)/,
  /^\/spaces(\/|$)/,
  /^\/products\/\[slug\]\/(configure|ar)$/,
  /^\/immersive(\/|$)/,
];

test('every account, auth, checkout, payment, room-design and capture screen stops replay', () => {
  const missing = NAV_REGISTRY.filter((entry) => MUST_BE_SENSITIVE.some((pattern) => pattern.test(entry.path)))
    .filter((entry) => sensitiveReason(entry.path) === undefined)
    .map((entry) => `${entry.id} ${entry.path}`);
  assert.deepEqual(missing, []);
});

test('the walk covers the screens the review named', () => {
  const byId = new Map<string, string>(NAV_REGISTRY.map((entry) => [entry.id, entry.path]));
  const reason = (id: string) => sensitiveReason(byId.get(id) ?? '');
  for (const id of ['account', 'sign-in', 'sign-up', 'verify-email', 'forgot-password', 'reset-password', 'account-privacy', 'account-settings']) {
    assert.ok(reason(id), id);
  }
  assert.equal(reason('sign-in'), 'auth');
  assert.equal(reason('checkout'), 'payment');
  assert.equal(reason('studio-plus'), 'payment');
  assert.equal(reason('spaces-detail'), 'room-design');
  assert.equal(reason('product-configure'), 'room-design');
  assert.equal(reason('product-ar'), 'camera');
  assert.equal(reason('consultation-call'), 'camera');
});

test('browsing screens keep replay', () => {
  for (const path of ['/', '/shop', '/products/[slug]', '/categories/[slug]', '/collections/[slug]', '/showroom', '/search', '/bag']) {
    assert.equal(sensitiveReason(path), undefined, path);
  }
});
