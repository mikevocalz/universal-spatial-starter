import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { storefrontCopySeed } from './copy/storefront.ts';
import { fill, parseStorefrontCopy, plural } from './copy-model.ts';

const screens = ['HomeScreen', 'ProductScreen', 'CollectionScreen', 'BagScreen'].map((name) => `screens/roots/${name}.tsx`);
const root = new URL('../', import.meta.url);

test('the four storefront screens take their words from Payload, never from a copy module', () => {
  for (const file of [...screens, 'storefront/book/parts.tsx']) {
    const source = readFileSync(new URL(file, root), 'utf8');
    assert.doesNotMatch(source, /storefront\/copy\/|from '\.\.\/copy\/|from '\.\/copy\//, `${file} imports a copy module`);
  }
});

test('only copy-model.ts reads the seed copy at run time (type imports aside)', () => {
  for (const file of ['storefront/storefront-copy.ts', ...screens]) {
    assert.doesNotMatch(readFileSync(new URL(file, root), 'utf8'), /^import (?!type )[^;]*copy\/storefront'/m, file);
  }
});

test('a missing or empty Payload field keeps the seed value; a set one wins', () => {
  const copy = parseStorefrontCopy({ product: { addToBag: 'Put it in the bag', added: '  ' }, bag: 'not a group' });
  assert.equal(copy.product.addToBag, 'Put it in the bag');
  assert.equal(copy.product.added, storefrontCopySeed.product.added);
  assert.equal(copy.bag.heading, storefrontCopySeed.bag.heading);
  assert.deepEqual(parseStorefrontCopy(null), storefrontCopySeed);
});

test('slots fill by name, and an unfilled slot never prints braces', () => {
  assert.equal(fill('Price in {cloth}', { cloth: 'sage wool' }), 'Price in sage wool');
  assert.equal(fill('See the {piece} in {cloth}', { piece: 'Arc sofa' }), 'See the Arc sofa in');
  assert.equal(plural(1, '1 piece', '{count} pieces'), '1 piece');
  assert.equal(plural(9, '1 piece', '{count} pieces'), '9 pieces');
});

test('every seed value is plain text a merchant can edit, under the admin length limit', () => {
  for (const group of Object.values(storefrontCopySeed)) {
    for (const value of Object.values(group)) {
      assert.equal(typeof value, 'string');
      assert.ok(value.length > 0 && value.length <= 400);
      assert.doesNotMatch(value, /—/, `no em dash: ${value}`);
    }
  }
});
