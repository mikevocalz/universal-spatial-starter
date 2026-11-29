import assert from 'node:assert/strict';
import test from 'node:test';
import { LEAD_PRODUCTS, productBySlug } from './catalog.ts';
import { formatDimensions } from './dimensions.ts';
import { formatMoney } from './money.ts';
import { MAX_QUANTITY, quoteBag } from './quote.ts';

test('prices print whole dollars, cents only when present, U+2212 for negatives', () => {
  assert.equal(formatMoney({ amount: 349500, currency: 'USD' }), '$3,495');
  assert.equal(formatMoney({ amount: 8950, currency: 'USD' }), '$89.50');
  assert.equal(formatMoney({ amount: -2500, currency: 'USD' }), '−$25');
  assert.throws(() => formatMoney({ amount: 10.5, currency: 'USD' }), TypeError);
});

test('the six lead products come from the seed with their seed prices and materials', () => {
  assert.deepEqual(LEAD_PRODUCTS.map((p) => p.slug), ['arc-sofa', 'form-lounge-chair', 'solace-swivel-chair', 'terra-dining-table', 'drift-daybed', 'halo-floor-lamp']);
  const sofa = productBySlug('arc-sofa');
  assert.deepEqual(sofa?.priceFrom, { amount: 349500, currency: 'USD' });
  assert.equal(sofa?.materials[0]?.name, 'Ivory bouclé');
  assert.equal(productBySlug('not-a-product'), undefined);
});

test('dimensions read in centimetres', () => {
  assert.equal(formatDimensions({ width: 2900, depth: 1300, height: 700 }), 'W 290 × D 130 × H 70 cm');
  assert.equal(formatDimensions({ width: 455, depth: 455, height: 1605 }), 'W 45.5 × D 45.5 × H 160.5 cm');
});

test('the server prices the bag from the catalog, in integer cents', () => {
  const quote = quoteBag([
    { slug: 'arc-sofa', material: 'sage-wool', quantity: 1 },
    { slug: 'halo-floor-lamp', material: 'travertine', quantity: 2 },
  ]);
  assert.equal(quote.subtotal.amount, 349500 + 2 * 69500);
  assert.equal(quote.count, 3);
  assert.ok(quote.lines.every((line) => Number.isInteger(line.total.amount)));
});

test('the bag drops what it cannot price and never trusts client quantities', () => {
  const quote = quoteBag([
    { slug: 'arc-sofa', material: 'walnut', quantity: 1 }, // not an Arc option
    { slug: 'unknown', material: 'sage-wool', quantity: 1 },
    { slug: 'arc-sofa', material: 'sage-wool', quantity: 0 },
    { slug: 'arc-sofa', material: 'sage-wool', quantity: 1.5 },
    { slug: 'arc-sofa', material: 'sage-wool', quantity: 99 },
  ]);
  assert.equal(quote.lines.length, 1);
  assert.equal(quote.lines[0]?.quantity, MAX_QUANTITY);
});

test('two entries for the same piece and material merge into one line', () => {
  const quote = quoteBag([
    { slug: 'form-lounge-chair', material: 'cognac-leather', quantity: 1 },
    { slug: 'form-lounge-chair', material: 'cognac-leather', quantity: 2 },
  ]);
  assert.equal(quote.lines.length, 1);
  assert.equal(quote.lines[0]?.quantity, 3);
});

test('the material parameter reads only known ids and keeps the rest of the URL', async () => {
  const { readMaterialParam, withMaterialParam } = await import('./material-param.ts');
  const ids = ['sage-wool', 'walnut'] as const;
  assert.equal(readMaterialParam('?material=sage-wool', ids), 'sage-wool');
  assert.equal(readMaterialParam('?material=velvet', ids), undefined);
  assert.equal(readMaterialParam('', ids), undefined);
  assert.equal(withMaterialParam('/labs/directions/index/products/arc-sofa', 'sage-wool'), '/labs/directions/index/products/arc-sofa?material=sage-wool');
  assert.equal(withMaterialParam('/p?x=1&material=walnut#top', 'sage-wool'), '/p?x=1&material=sage-wool#top');
  assert.equal(withMaterialParam('/p?material=walnut', null), '/p');
});

test('copy names the piece, the cloth and the count in plain sentences', async () => {
  const { homeCopy } = await import('./copy/home.ts');
  const { productCopy } = await import('./copy/product.ts');
  assert.equal(homeCopy.materialsShowing(1, 'Walnut'), '1 piece in walnut');
  assert.equal(homeCopy.materialsShowing(3, 'Sage wool'), '3 pieces in sage wool');
  assert.equal(homeCopy.cardMaterials(['Travertine']), 'Comes in travertine');
  assert.equal(homeCopy.cardMaterials(['Ivory bouclé', 'Oatmeal linen', 'Sage wool']), 'Comes in ivory bouclé, oatmeal linen and sage wool');
  assert.equal(productCopy.added('Arc Modular Sofa', 'Sage wool'), 'Arc Modular Sofa in sage wool is in your bag.');
  assert.equal(productCopy.swatchNote('Sage wool', 'Ivory bouclé'), 'Sage wool sample. The photos show ivory bouclé; yours is made in sage wool.');
});
