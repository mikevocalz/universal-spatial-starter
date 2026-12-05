import assert from 'node:assert/strict';
import test from 'node:test';

import { IMAGE_KEYS } from '../images/keys.ts';
import { SEED_PRODUCTS } from './catalog.ts';
import { LEAD_PRODUCT_PREVIEWS } from './lead-product-preview.ts';

test('motion stories get exactly the bundled lead products and current display fields', () => {
  const leadSlugs = IMAGE_KEYS
    .filter((key) => key.startsWith('products/') && key.endsWith('-packshot'))
    .map((key) => key.slice('products/'.length, -'-packshot'.length));
  assert.deepEqual(Object.keys(LEAD_PRODUCT_PREVIEWS).sort(), leadSlugs.sort());
  for (const [slug, preview] of Object.entries(LEAD_PRODUCT_PREVIEWS)) {
    const seed = SEED_PRODUCTS.find((product) => product.slug === slug);
    assert.ok(seed, `${slug} is missing from the seed catalog`);
    const { title, collection, priceFromUSDCents, designNote } = seed;
    assert.deepEqual(preview, { title, collection, priceFromUSDCents, designNote });
  }
});
