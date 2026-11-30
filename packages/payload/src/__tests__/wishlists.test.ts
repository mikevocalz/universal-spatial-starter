import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isProductId, itemsProblem, MAX_WISHLIST_ITEMS, parseToggleBody, productIdsFromDoc, toggleProductId } from '../wishlists/rules.ts';

describe('isProductId', () => {
  it('takes Medusa product ids only', () => {
    assert.equal(isProductId('prod_01JABCDEF0123456789XYZ'), true);
    assert.equal(isProductId(`prod_${'a'.repeat(64)}`), true);
    for (const bad of ['', 'prod_', `prod_${'a'.repeat(65)}`, 'variant_01X', 'prod_01-X', 'PROD_01X', ' prod_01X', 'prod_01X\n', 42, null]) {
      assert.equal(isProductId(bad), false, JSON.stringify(bad));
    }
  });
});

describe('parseToggleBody', () => {
  it('accepts { productId, saved }', () => {
    assert.deepEqual(parseToggleBody({ productId: 'prod_01X', saved: true }), { ok: true, productId: 'prod_01X', saved: true });
    assert.deepEqual(parseToggleBody({ productId: 'prod_01X', saved: false }), { ok: true, productId: 'prod_01X', saved: false });
  });

  it('refuses anything else, naming each problem', () => {
    assert.equal(parseToggleBody(null).ok, false);
    assert.equal(parseToggleBody([]).ok, false);
    const both = parseToggleBody({ productId: 'sofa', saved: 'yes' });
    assert.equal(both.ok, false);
    assert.equal(!both.ok && both.errors.length, 2);
    assert.equal(parseToggleBody({ productId: 'prod_01X' }).ok, false);
  });
});

describe('toggleProductId', () => {
  it('adds at the end and removes in place', () => {
    assert.deepEqual(toggleProductId(['prod_A'], 'prod_B', true), { kind: 'changed', productIds: ['prod_A', 'prod_B'] });
    assert.deepEqual(toggleProductId(['prod_A', 'prod_B', 'prod_C'], 'prod_B', false), { kind: 'changed', productIds: ['prod_A', 'prod_C'] });
  });

  it('is idempotent', () => {
    assert.deepEqual(toggleProductId(['prod_A'], 'prod_A', true), { kind: 'unchanged', productIds: ['prod_A'] });
    assert.deepEqual(toggleProductId(['prod_A'], 'prod_B', false), { kind: 'unchanged', productIds: ['prod_A'] });
  });

  it('refuses a new product on a full list but still removes from one', () => {
    const full = Array.from({ length: MAX_WISHLIST_ITEMS }, (_, i) => `prod_${i}`);
    assert.equal(toggleProductId(full, 'prod_new', true).kind, 'full');
    assert.equal(toggleProductId(full, 'prod_0', true).kind, 'unchanged');
    assert.equal(toggleProductId(full, 'prod_0', false).productIds.length, MAX_WISHLIST_ITEMS - 1);
  });

  it('leaves its input alone', () => {
    const existing = ['prod_A'];
    toggleProductId(existing, 'prod_B', true);
    toggleProductId(existing, 'prod_A', false);
    assert.deepEqual(existing, ['prod_A']);
  });
});

describe('productIdsFromDoc', () => {
  it('reads Payload array rows and drops repeats and junk', () => {
    assert.deepEqual(productIdsFromDoc([{ id: 'r1', productId: 'prod_A' }, { id: 'r2', productId: 'prod_B' }, { productId: 'prod_A' }, { id: 'r3' }, null]), ['prod_A', 'prod_B']);
    assert.deepEqual(productIdsFromDoc(undefined), []);
  });
});

describe('itemsProblem', () => {
  it('passes an empty or valid list', () => {
    assert.equal(itemsProblem(undefined), true);
    assert.equal(itemsProblem([]), true);
    assert.equal(itemsProblem([{ productId: 'prod_A' }, { productId: 'prod_B' }]), true);
  });

  it('refuses repeats, bad ids and too many rows', () => {
    assert.match(String(itemsProblem([{ productId: 'prod_A' }, { productId: 'prod_A' }])), /twice/);
    assert.match(String(itemsProblem([{ productId: 'sofa' }])), /Medusa product id/);
    const tooMany = Array.from({ length: MAX_WISHLIST_ITEMS + 1 }, (_, i) => ({ productId: `prod_${i}` }));
    assert.match(String(itemsProblem(tooMany)), /at most 200/);
  });
});
