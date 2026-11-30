import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { createMemoryCommerce, DEMO_CATALOG } from '../memory.ts';
import { runCommerceContract } from './contract.ts';

runCommerceContract('memory', () => {
  const provider = createMemoryCommerce();
  return { provider, variantA: 'variant_demo_chair_cognac', variantB: 'variant_demo_table', settle: (cartId, outcome) => provider.confirmDemoPayment(cartId, outcome) };
});

test('memory: reads as demo mode and computes no tax', async () => {
  const provider = createMemoryCommerce();
  assert.equal(provider.mode, 'demo');
  assert.match(provider.state().reason ?? '', /demo/i);
  const quote = await provider.createCart([{ variantId: 'variant_demo_table', quantity: 2 }]);
  assert.equal(quote.tax, null);
  assert.equal(quote.subtotal.amount, 139_000);
});

test('memory: out-of-stock and unknown variants are refused', async () => {
  const provider = createMemoryCommerce();
  await assert.rejects(provider.createCart([{ variantId: 'variant_demo_chair_espresso', quantity: 1 }]), { code: 'out_of_stock' });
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

test('memory: the demo catalog uses the handles, titles, SKUs and prices of apps/medusa\'s catalog seed', () => {
  // seed-catalog.ts: handle = slug, one variant per material titled like "Ivory boucle",
  // sku `${slug}-${material}`, every variant at priceFromUSDCents.
  const seed = JSON.parse(readFileSync(new URL('../../../assets/seed/products.json', import.meta.url), 'utf8')) as {
    slug: string;
    title: string;
    priceFromUSDCents: number;
    materialOptions: string[];
  }[];
  const label = (key: string) => key.charAt(0).toUpperCase() + key.slice(1).replace(/-/g, ' ');
  for (const product of DEMO_CATALOG) {
    const source = seed.find((p) => p.slug === product.handle);
    assert.ok(source, `${product.handle} is in the seed catalog`);
    assert.equal(product.title, source.title);
    const expected = source.materialOptions.map((m) => ({ title: label(m), sku: `${source.slug}-${m}`, price: source.priceFromUSDCents }));
    assert.deepEqual(product.variants.map((v) => ({ title: v.title, sku: v.sku, price: v.price })), expected);
  }
});

test('memory: the demo store offers no white-glove slots and holds none', async () => {
  const provider = createMemoryCommerce();
  const quote = await provider.createCart([{ variantId: 'variant_demo_table', quantity: 1 }]);
  const slots = await provider.getDeliverySlots(quote.cartId);
  assert.equal(slots.available, false);
  assert.deepEqual(slots.slots, []);
  await assert.rejects(provider.holdDeliverySlot(quote.cartId, 'dwin_demo@2026-12-01'), { code: 'not_ready' });
  await assert.rejects(provider.holdDeliverySlot(quote.cartId, 'not a slot'), { code: 'invalid_input' });
  await assert.rejects(provider.getDeliverySlots('cart_missing'), { code: 'not_found' });
});
