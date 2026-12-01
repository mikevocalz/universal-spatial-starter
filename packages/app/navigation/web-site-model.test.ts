import assert from 'node:assert/strict';
import { test } from 'node:test';
import { webSiteModel } from './web-site-model.ts';

test('the public ATELIER website has editorial categories, brand utilities and real footer destinations', () => {
  const anonymous = webSiteModel({ app: 'web', flags: { labs: false }, session: null });
  assert.deepEqual(anonymous.primary.map(({ path }) => path), ['/shop', '/showroom', '/spaces']);
  assert.deepEqual(anonymous.utilities.map(({ path }) => path), ['/search', '/wishlist', '/account', '/bag']);
  assert.ok(Object.values(anonymous).flat().every((entry) => !('path' in entry) || !entry.path.startsWith('/labs')));
  assert.ok(anonymous.footer.some(({ entries }) => entries.some(({ path }) => path === '/account/privacy')));
  assert.ok(anonymous.footer.every(({ entries }) => entries.every(({ path }) => path !== '/orders')));
  assert.ok(anonymous.mobile.every(({ status }) => status === 'live'));
});

test('signed-in footer services use live destinations without exposing starter labs', () => {
  const signedIn = webSiteModel({ app: 'web', flags: { labs: true }, session: { roles: [] } });
  const services = signedIn.footer.find(({ title }) => title === 'Customer services');
  assert.ok(services?.entries.some(({ path }) => path === '/track'));
  assert.ok(signedIn.footer.every(({ entries }) => entries.every(({ path }) => !path.startsWith('/labs'))));
});
