import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { BUSINESS_MODULES } from '@acme/app/business/capabilities';
import { readDeploymentBusiness } from './deployment.ts';

test('existing ATELIER deployments keep the furniture demo with every module but the kitchen', () => {
  assert.deepEqual(readDeploymentBusiness({}), { slug: 'atelier', industry: 'furniture', modules: BUSINESS_MODULES.filter((module) => module !== 'kitchen') });
});

test('restaurant and furniture deployments evaluate their own configuration', () => {
  const restaurant = { BUSINESS_SLUG: 'uptaco', BUSINESS_INDUSTRY: 'restaurant' };
  assert.deepEqual(readDeploymentBusiness(restaurant), { slug: 'uptaco', industry: 'restaurant', modules: ['wishlist', 'inbox', 'delivery-tracking', 'kitchen'] });
  assert.ok(!readDeploymentBusiness({ ...restaurant, BUSINESS_DISABLE: 'kitchen' }).modules.includes('kitchen'));
  assert.ok(readDeploymentBusiness({ ...restaurant, BUSINESS_ENABLE: 'consultations' }).modules.includes('consultations'));
  assert.ok(!readDeploymentBusiness({ BUSINESS_DISABLE: 'consultations' }).modules.includes('consultations'));
});

test('invalid policy fails at configuration instead of silently falling back', () => {
  assert.throws(() => readDeploymentBusiness({ BUSINESS_INDUSTRY: 'toString' }), /BUSINESS_INDUSTRY/);
  assert.throws(() => readDeploymentBusiness({ BUSINESS_ENABLE: 'on' }), /BUSINESS_ENABLE/);
  assert.throws(() => readDeploymentBusiness({ BUSINESS_SLUG: 'another/store' }), /BUSINESS_SLUG/);
  assert.throws(() => readDeploymentBusiness({ BUSINESS_DISABLE: 'inbox' }), /consultations requires inbox/);
});
