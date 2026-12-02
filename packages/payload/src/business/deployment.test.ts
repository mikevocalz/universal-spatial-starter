import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { readDeploymentBusiness } from './deployment.ts';

test('existing Atelier deployments retain furniture consultations', () => {
  assert.deepEqual(readDeploymentBusiness({}), { slug: 'atelier', industry: 'furniture', consultations: true });
});

test('restaurant and furniture deployments evaluate their own configuration', () => {
  const restaurant = { BUSINESS_SLUG: 'uptaco', BUSINESS_INDUSTRY: 'restaurant' };
  assert.deepEqual(readDeploymentBusiness(restaurant), { slug: 'uptaco', industry: 'restaurant', consultations: false });
  assert.equal(readDeploymentBusiness({ ...restaurant, BUSINESS_CONSULTATIONS: 'true' }).consultations, true);
  assert.equal(readDeploymentBusiness({ BUSINESS_CONSULTATIONS: 'false' }).consultations, false);
  assert.equal(readDeploymentBusiness({}).consultations, true);
});

test('invalid policy fails at configuration instead of silently falling back', () => {
  assert.throws(() => readDeploymentBusiness({ BUSINESS_INDUSTRY: 'toString' }), /BUSINESS_INDUSTRY/);
  assert.throws(() => readDeploymentBusiness({ BUSINESS_CONSULTATIONS: 'on' }), /BUSINESS_CONSULTATIONS/);
  assert.throws(() => readDeploymentBusiness({ BUSINESS_SLUG: 'another/store' }), /BUSINESS_SLUG/);
});
