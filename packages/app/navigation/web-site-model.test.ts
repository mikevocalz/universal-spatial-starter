import assert from 'node:assert/strict';
import { test } from 'node:test';
import { webSiteModel } from './web-site-model.ts';

test('the public ATELIER website has editorial categories, brand utilities and real footer destinations', () => {
  const anonymous = webSiteModel({ app: 'web', flags: { labs: false }, session: null });
  assert.deepEqual(anonymous.primary.map(({ path }) => path), ['/shop', '/showroom', '/spaces']);
  assert.deepEqual(anonymous.utilities.map(({ path }) => path), ['/search', '/wishlist', '/account', '/bag']);
  assert.deepEqual(anonymous.labs, []);
  assert.ok(anonymous.footer.some(({ entries }) => entries.some(({ path }) => path === '/account/privacy')));
  assert.ok(anonymous.footer.every(({ entries }) => entries.every(({ path }) => path !== '/orders')));
  assert.ok(anonymous.mobile.every(({ status }) => status === 'live'));
});

test('signed-in footer services and dev labs use their real routes', () => {
  const signedIn = webSiteModel({ app: 'web', flags: { labs: true }, session: { roles: [] } });
  const services = signedIn.footer.find(({ title }) => title === 'Customer services');
  assert.ok(services?.entries.some(({ path }) => path === '/track'));
  assert.equal(signedIn.labs[0]?.path, '/labs');
  assert.ok(signedIn.labs.every(({ path }) => path !== '/'));
});
