import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NAV_REGISTRY } from './registry.ts';
import { NATIVE_SCROLL_ROUTES, SMOOTH_SCROLL_ROUTES, matchesRoutePattern, smoothScrollRoute } from './smooth-scroll-routes.ts';

test('every storefront route in the prompt §3.1 set scrolls through Lenis', () => {
  for (const path of ['/', '/home', '/shop', '/products/arc-sofa', '/products/arc-sofa/configure', '/collections/soft-forms', '/showroom', '/showroom/soft-forms-living-room', '/spaces', '/spaces/new', '/search', '/wishlist', '/bag']) {
    assert.equal(smoothScrollRoute(path), true, path);
  }
});

test('query strings and hashes do not change the answer', () => {
  assert.equal(smoothScrollRoute('/search?q=sofa'), true);
  assert.equal(smoothScrollRoute('/products/arc-sofa#materials'), true);
});

test('checkout, account, inbox, consultation calls and labs keep native scroll', () => {
  for (const path of ['/checkout', '/checkout/confirm-order', '/account', '/account/sign-in', '/account/membership/plans', '/inbox', '/inbox/0', '/consultations/c1/call', '/labs', '/labs/directions/index/products/arc-sofa', '/orders', '/orders/o1', '/track', '/returns']) {
    assert.equal(smoothScrollRoute(path), false, path);
  }
});

test('routes in neither list keep native scroll', () => {
  for (const path of ['/notifications', '/game', '/native', '/products/arc-sofa/ar', '/products']) {
    assert.equal(smoothScrollRoute(path), false, path);
  }
});

test('a [param] segment matches exactly one non-empty segment', () => {
  assert.equal(matchesRoutePattern('/products/arc-sofa', '/products/[slug]'), true);
  assert.equal(matchesRoutePattern('/products', '/products/[slug]'), false);
  assert.equal(matchesRoutePattern('/products/a/b', '/products/[slug]'), false);
});

test('every exclusion carries a reason, and no smooth pattern sits under an excluded prefix', () => {
  for (const { prefix, reason } of NATIVE_SCROLL_ROUTES) {
    assert.ok(reason.length > 20, prefix);
    for (const pattern of SMOOTH_SCROLL_ROUTES as readonly string[]) assert.ok(pattern === '/' || (!pattern.startsWith(`${prefix}/`) && pattern !== prefix), `${pattern} under ${prefix}`);
  }
});

test('each smooth pattern is a route the registry knows, or the store home at /', () => {
  const known = new Set(NAV_REGISTRY.map((entry) => entry.path));
  for (const pattern of SMOOTH_SCROLL_ROUTES) assert.ok(known.has(pattern), pattern);
});
