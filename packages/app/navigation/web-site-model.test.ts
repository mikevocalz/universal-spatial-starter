import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BUSINESS_MODULES, resolveBusinessProfile } from '../business/capabilities.ts';
import { webSiteModel } from './web-site-model.ts';

test('the public ATELIER website has editorial categories, brand utilities and real footer destinations', () => {
  const anonymous = webSiteModel({ app: 'web', flags: { labs: false }, session: null, journal: true, modules: BUSINESS_MODULES });
  assert.deepEqual(anonymous.primary.map(({ path }) => path), ['/shop', '/showroom', '/spaces', '/blog', '/consultations']);
  assert.deepEqual(anonymous.utilities.map(({ path }) => path), ['/search', '/wishlist', '/account', '/bag']);
  assert.ok(Object.values(anonymous).flat().every((entry) => !('path' in entry) || !entry.path.startsWith('/labs')));
  assert.ok(anonymous.footer.some(({ entries }) => entries.some(({ path }) => path === '/account/privacy')));
  assert.ok(anonymous.footer.every(({ entries }) => entries.every(({ path }) => path !== '/orders')));
  for (const entries of [anonymous.primary, anonymous.mobile, anonymous.footer.flatMap(group => group.entries)]) {
    const booking = entries.find(entry => entry.id === 'consultations');
    assert.equal(booking?.label, 'Book');
    assert.equal(booking?.path, '/consultations');
  }
  assert.ok(anonymous.mobile.every(({ status }) => status === 'live'));
});

test('signed-in footer services use live destinations without exposing starter labs', () => {
  const signedIn = webSiteModel({ app: 'web', flags: { labs: true }, session: { roles: [] }, modules: BUSINESS_MODULES });
  const services = signedIn.footer.find(({ title }) => title === 'Customer services');
  assert.ok(services?.entries.some(({ path }) => path === '/track'));
  assert.ok(signedIn.footer.every(({ entries }) => entries.every(({ path }) => !path.startsWith('/labs'))));
});

test('a business without the furniture modules gets a website without their links', () => {
  const { modules } = resolveBusinessProfile({ slug: 'lunch-counter', industry: 'restaurant' });
  const model = webSiteModel({ app: 'web', flags: { labs: false }, session: { roles: [] }, modules });
  const paths = [...model.primary, ...model.utilities, ...model.mobile, ...model.footer.flatMap(({ entries }) => entries)].map(({ path }) => path);
  assert.deepEqual(model.primary.map(({ path }) => path), ['/shop']);
  for (const path of ['/showroom', '/spaces', '/consultations', '/account/membership/plans', '/returns']) assert.ok(!paths.includes(path), path);
  for (const path of ['/wishlist', '/inbox', '/track']) assert.ok(paths.includes(path), path);
  assert.deepEqual(model.footer.map(({ title }) => title), ['Explore', 'Customer services']);
});
