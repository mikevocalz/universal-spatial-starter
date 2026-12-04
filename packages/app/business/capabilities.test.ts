import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BUSINESS_MODULES,
  INDUSTRIES,
  INDUSTRY_TEMPLATES,
  hasModule,
  modulePrerequisiteProblems,
  resolveBusinessProfile,
} from './capabilities.ts';

test('without settings a deployment is the ATELIER furniture demo with every module', () => {
  assert.deepEqual(resolveBusinessProfile({}), { slug: 'atelier', industry: 'furniture', modules: BUSINESS_MODULES });
  assert.deepEqual(resolveBusinessProfile({ slug: ' ', industry: '', enable: '', disable: '  ' }), resolveBusinessProfile());
});

test('every industry has a template whose modules meet their prerequisites', () => {
  assert.deepEqual(Object.keys(INDUSTRY_TEMPLATES).sort(), [...INDUSTRIES].sort());
  for (const industry of INDUSTRIES) {
    assert.deepEqual(modulePrerequisiteProblems(INDUSTRY_TEMPLATES[industry].modules), [], industry);
    assert.deepEqual(resolveBusinessProfile({ industry }).modules, BUSINESS_MODULES.filter((m) => INDUSTRY_TEMPLATES[industry].modules.includes(m)));
  }
});

test('two businesses resolve to distinct profiles from their own settings', () => {
  const furniture = resolveBusinessProfile({ slug: 'atelier', industry: 'furniture', disable: 'membership' });
  const restaurant = resolveBusinessProfile({ slug: 'lunch-counter', industry: 'restaurant', enable: 'returns', disable: 'wishlist' });
  assert.equal(hasModule(furniture, 'spaces'), true);
  assert.equal(hasModule(furniture, 'membership'), false);
  assert.deepEqual(restaurant, { slug: 'lunch-counter', industry: 'restaurant', modules: ['inbox', 'delivery-tracking', 'returns'] });
});

test('optional modules switch independently but never without their prerequisites', () => {
  assert.equal(hasModule(resolveBusinessProfile({ industry: 'restaurant', enable: 'consultations' }), 'consultations'), true);
  assert.throws(() => resolveBusinessProfile({ industry: 'digital', enable: 'consultations', disable: 'inbox' }), /consultations requires inbox/);
  assert.throws(() => resolveBusinessProfile({ industry: 'furniture', disable: 'spaces' }), /membership requires spaces/);
  assert.equal(hasModule(resolveBusinessProfile({ industry: 'furniture', disable: 'spaces, membership' }), 'spaces'), false);
});

test('invalid settings fail instead of falling back to another configuration', () => {
  assert.throws(() => resolveBusinessProfile({ industry: 'toString' }), /BUSINESS_INDUSTRY/);
  assert.throws(() => resolveBusinessProfile({ slug: 'another/store' }), /BUSINESS_SLUG/);
  assert.throws(() => resolveBusinessProfile({ slug: 'A'.repeat(3) }), /BUSINESS_SLUG/);
  assert.throws(() => resolveBusinessProfile({ slug: 'a'.repeat(64) }), /BUSINESS_SLUG/);
  assert.throws(() => resolveBusinessProfile({ enable: 'checkout' }), /BUSINESS_ENABLE lists "checkout"/);
  assert.throws(() => resolveBusinessProfile({ disable: 'wishlist,,' }), /BUSINESS_DISABLE lists ""/);
  assert.throws(() => resolveBusinessProfile({ enable: 'ar', disable: 'ar' }), /both list ar/);
});
