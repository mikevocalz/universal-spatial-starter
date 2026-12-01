import assert from 'node:assert/strict';
import test from 'node:test';
import { SEED_PRODUCTS } from '@acme/assets/seed/catalog';
import { MATERIALS } from '../../../../storefront/materials.ts';
import { isStarterCatalogPhoto } from '../../../../storefront/starter-catalog-photos.ts';
import { answeringHandles, collectionSlug, pieceCountFor, pieceFromSeed } from './model.ts';

const hasPackshot = (slug: string) => isStarterCatalogPhoto(`${slug}-packshot.jpg`);

test('every material in the book has a piece photographed in it', () => {
  const answers = answeringHandles(SEED_PRODUCTS, hasPackshot);
  assert.deepEqual([...answers.keys()].sort(), MATERIALS.map((m) => m.id).sort());
  assert.equal(answers.get('sage-wool'), 'cove-loveseat');
  assert.equal(answers.get('ivory-boucle'), 'arc-sofa');
  for (const [material, slug] of answers) {
    assert.equal(SEED_PRODUCTS.find((p) => p.slug === slug)?.materialOptions[0], material);
  }
});

test('a piece without a packshot never answers a material', () => {
  const answers = answeringHandles(SEED_PRODUCTS, (slug) => slug !== 'arc-sofa' && hasPackshot(slug));
  assert.notEqual(answers.get('ivory-boucle'), 'arc-sofa');
});

test('collection slugs and counts', () => {
  assert.equal(collectionSlug('Soft Forms'), 'soft-forms');
  assert.equal(collectionSlug('Travertine Studio'), 'travertine-studio');
  assert.ok(pieceCountFor(SEED_PRODUCTS, 'sage-wool') >= 1);
});

test('a seed-only piece carries no price', () => {
  const seed = SEED_PRODUCTS.find((p) => p.slug === 'arc-sofa');
  assert.ok(seed);
  const piece = pieceFromSeed(seed, []);
  assert.equal(piece.price, null);
  assert.equal(piece.photographedIn, 'ivory-boucle');
});
