import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { linesFromDoc, MAX_BAG_LINES, MAX_LINE_QUANTITY, mergeLines, parseMergeBody } from '../bags/merge.ts';

describe('parseMergeBody', () => {
  it('accepts lines with and without a variant', () => {
    assert.deepEqual(
      parseMergeBody({ items: [{ productId: 'sofa-arlo', variantId: 'boucle-oat', quantity: 2 }, { productId: 'lamp_7', quantity: 1 }] }),
      { ok: true, items: [{ productId: 'sofa-arlo', variantId: 'boucle-oat', quantity: 2 }, { productId: 'lamp_7', quantity: 1 }] },
    );
  });

  it('treats a null variant as none', () => {
    assert.deepEqual(parseMergeBody({ items: [{ productId: 'p1', variantId: null, quantity: 1 }] }), { ok: true, items: [{ productId: 'p1', quantity: 1 }] });
  });

  it('accepts an empty guest bag', () => {
    assert.deepEqual(parseMergeBody({ items: [] }), { ok: true, items: [] });
  });

  for (const [label, body] of [
    ['no body', undefined],
    ['an array body', []],
    ['items not an array', { items: 'p1' }],
  ] as const) {
    it(`refuses ${label}`, () => {
      assert.equal(parseMergeBody(body).ok, false);
    });
  }

  it('refuses the whole body when one line is bad, naming each problem', () => {
    const result = parseMergeBody({
      items: [
        { productId: 'ok', quantity: 1 },
        { productId: '', quantity: 1 },
        { productId: 'p2', variantId: 'has space', quantity: 1 },
        { productId: 'p3', quantity: 0 },
        { productId: 'p4', quantity: 1.5 },
        { productId: 'p5', quantity: MAX_LINE_QUANTITY + 1 },
        { productId: 'x'.repeat(129), quantity: 1 },
        'not an object',
      ],
    });
    assert.equal(result.ok, false);
    assert.ok(!result.ok);
    assert.equal(result.errors.length, 7);
    assert.match(result.errors[0]!, /items\[1\]\.productId/);
    assert.match(result.errors[6]!, /items\[7\] must be an object/);
  });

  it('refuses more than the bag can hold', () => {
    const items = Array.from({ length: MAX_BAG_LINES + 1 }, (_, i) => ({ productId: `p${i}`, quantity: 1 }));
    assert.equal(parseMergeBody({ items }).ok, false);
  });

  it('refuses ids that could smuggle markup or paths', () => {
    for (const productId of ['<script>', '../etc', 'a/b', '-leading-dash']) {
      assert.equal(parseMergeBody({ items: [{ productId, quantity: 1 }] }).ok, false, productId);
    }
  });
});

describe('mergeLines', () => {
  it('adds quantities of the same product and variant', () => {
    const { items, applied } = mergeLines([{ productId: 'p1', variantId: 'v1', quantity: 2 }], [{ productId: 'p1', variantId: 'v1', quantity: 3 }]);
    assert.deepEqual(items, [{ productId: 'p1', variantId: 'v1', quantity: 5 }]);
    assert.equal(applied, 1);
  });

  it('keeps different variants of one product apart', () => {
    const { items } = mergeLines([{ productId: 'p1', variantId: 'v1', quantity: 1 }], [{ productId: 'p1', variantId: 'v2', quantity: 1 }, { productId: 'p1', quantity: 1 }]);
    assert.deepEqual(items, [
      { productId: 'p1', variantId: 'v1', quantity: 1 },
      { productId: 'p1', variantId: 'v2', quantity: 1 },
      { productId: 'p1', quantity: 1 },
    ]);
  });

  it('collapses duplicate guest lines', () => {
    const { items, applied } = mergeLines([], [{ productId: 'p1', quantity: 1 }, { productId: 'p1', quantity: 4 }]);
    assert.deepEqual(items, [{ productId: 'p1', quantity: 5 }]);
    assert.equal(applied, 2);
  });

  it('caps a line at the most units allowed and counts no-op lines as not applied', () => {
    const { items, applied } = mergeLines([{ productId: 'p1', quantity: MAX_LINE_QUANTITY }], [{ productId: 'p1', quantity: 5 }]);
    assert.deepEqual(items, [{ productId: 'p1', quantity: MAX_LINE_QUANTITY }]);
    assert.equal(applied, 0);
  });

  it('leaves out new lines once the bag is full, but still tops up existing ones', () => {
    const full = Array.from({ length: MAX_BAG_LINES }, (_, i) => ({ productId: `p${i}`, quantity: 1 }));
    const { items, applied, dropped } = mergeLines(full, [{ productId: 'new', quantity: 1 }, { productId: 'p0', quantity: 1 }]);
    assert.equal(items.length, MAX_BAG_LINES);
    assert.equal(items[0]!.quantity, 2);
    assert.equal(applied, 1);
    assert.equal(dropped, 1);
  });

  it('does not modify its inputs', () => {
    const existing = [{ productId: 'p1', quantity: 1 }];
    const incoming = [{ productId: 'p1', quantity: 1 }];
    mergeLines(existing, incoming);
    assert.deepEqual(existing, [{ productId: 'p1', quantity: 1 }]);
    assert.deepEqual(incoming, [{ productId: 'p1', quantity: 1 }]);
  });
});

describe('linesFromDoc', () => {
  it('drops Payload row ids and null variants', () => {
    assert.deepEqual(
      linesFromDoc([
        { id: 'row1', productId: 'p1', variantId: null, quantity: 2 },
        { id: 'row2', productId: 'p2', variantId: 'v', quantity: 1 },
        { id: 'row3', productId: 'p3', variantId: '', quantity: 1 },
      ]),
      [{ productId: 'p1', quantity: 2 }, { productId: 'p2', variantId: 'v', quantity: 1 }, { productId: 'p3', quantity: 1 }],
    );
  });

  it('reads a missing items array as empty', () => {
    assert.deepEqual(linesFromDoc(undefined), []);
  });
});
