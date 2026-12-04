import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BUSINESS_DOMAINS, parseAdaptation, proposedBusinessSettings } from './adaptation.ts';

const request = {
  version: 1, slug: 'three-chair-salon', industry: 'services', mode: 'square-first',
  brand: { name: 'Three Chair Salon', primaryColor: '#123456', accentColor: '#ABCDEF' },
  enable: [], disable: [],
};
test('a Square-first proposal is review-only and selects one authority per domain', () => {
  const plan = parseAdaptation(request);
  assert.equal(plan.status, 'requires-review');
  assert.deepEqual(Object.keys(plan.ownership), [...BUSINESS_DOMAINS]);
  assert.ok(Object.values(plan.ownership).every((owner) => owner === 'square'));
  assert.equal(plan.brand.accentColor, '#abcdef');
  assert.equal(proposedBusinessSettings(plan).BUSINESS_INDUSTRY, 'services');
});
test('hybrid can preserve internal commerce while delegating appointments', () => {
  const base = parseAdaptation({ ...request, mode: 'medusa-first' });
  const hybrid = parseAdaptation({ ...request, mode: 'hybrid', ownership: { ...base.ownership, appointments: 'square' } });
  assert.equal(hybrid.ownership.appointments, 'square');
  assert.equal(hybrid.ownership.orders, 'medusa');
  assert.throws(() => parseAdaptation({ ...request, mode: 'hybrid', ownership: { ...hybrid.ownership, payments: 'square' } }), /share an authority/);
  assert.throws(() => parseAdaptation({ ...request, mode: 'hybrid', ownership: { appointments: 'square' } }), /Missing owner/);
});
test('untrusted AI output cannot inject scopes, roles, credentials, routes or unsupported modules', () => {
  assert.throws(() => parseAdaptation({ ...request, token: 'secret' }), /Unknown/);
  assert.throws(() => parseAdaptation({ ...request, enable: ['invented-module'] }), /Invalid modules/);
  assert.throws(() => parseAdaptation({ ...request, slug: '../other' }), /BUSINESS_SLUG/);
  assert.throws(() => parseAdaptation({ ...request, enable: ['consultations'], disable: ['inbox'] }), /requires inbox/);
  assert.throws(() => parseAdaptation({ ...request, brand: { ...request.brand, primaryColor: 'url(evil)' } }), /brand color/);
  assert.throws(() => parseAdaptation({ ...request, ownership: {} }), /Only hybrid/);
});
