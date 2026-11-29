import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMemoryCommerce } from '../memory.ts';
import { runCommerceContract } from './contract.ts';

runCommerceContract('memory', () => {
  const provider = createMemoryCommerce();
  return { provider, variantA: 'variant_demo_chair_oak', variantB: 'variant_demo_table', settle: (cartId, outcome) => provider.confirmDemoPayment(cartId, outcome) };
});

test('memory: reads as demo mode and computes no tax', async () => {
  const provider = createMemoryCommerce();
  assert.equal(provider.mode, 'demo');
  assert.match(provider.state().reason ?? '', /demo/i);
  const quote = await provider.createCart([{ variantId: 'variant_demo_table', quantity: 2 }]);
  assert.equal(quote.tax, null);
  assert.equal(quote.subtotal.amount, 69_900);
});

test('memory: out-of-stock and unknown variants are refused', async () => {
  const provider = createMemoryCommerce();
  await assert.rejects(provider.createCart([{ variantId: 'variant_demo_chair_walnut', quantity: 1 }]), { code: 'out_of_stock' });
  await assert.rejects(provider.createCart([{ variantId: 'variant_nope', quantity: 1 }]), { code: 'not_found' });
});

test('memory: changing lines after checkout started drops the session for the old amount', async () => {
  const provider = createMemoryCommerce();
  const quote = await provider.createCart([{ variantId: 'variant_demo_table', quantity: 1 }]);
  await provider.startCheckout({
    cartId: quote.cartId,
    email: 'buyer@example.com',
    shippingAddress: { firstName: 'T', lastName: 'B', address1: '1 St', city: 'C', province: 'NY', postalCode: '1', countryCode: 'US' },
    shippingOptionId: quote.shippingOptions[0]!.id,
  });
  await provider.setLines(quote.cartId, [{ variantId: 'variant_demo_table', quantity: 2 }]);
  assert.throws(() => provider.confirmDemoPayment(quote.cartId), { code: 'not_ready' });
  await assert.rejects(provider.completeCheckout(quote.cartId), { code: 'not_ready' });
});
