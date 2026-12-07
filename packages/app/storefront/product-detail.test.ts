// The product page's split between Payload and Medusa, with Payload content
// present and absent. The same split runs against a real Medusa and Payload in
// apps/medusa/integration-tests/http/storefront.spec.ts.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { StoreProductWithContent } from '@acme/commerce/storefront/types';
import { catalogProductDetail, defaultChoice, galleryForChoice, moneyFromMedusa, productDetail, variantFor } from './product-detail.ts';

const media = (key: string, alt: string) => ({ id: 1, alt, starterAsset: key, url: '' });

function medusaProduct(payload: Record<string, unknown> | null): StoreProductWithContent {
  return {
    id: 'prod_arc',
    handle: 'arc-sofa',
    title: 'Arc Modular Sofa (Medusa)',
    description: 'Medusa description',
    thumbnail: 'https://cdn.atelier.test/arc.jpg',
    images: [],
    width: 2400,
    length: 980,
    height: 720,
    options: [{ id: 'opt_material', title: 'Material', values: [{ id: 'v1', value: 'ivory-boucle' }, { id: 'v2', value: 'sage-wool' }] }],
    variants: [
      { id: 'var_ivory', title: 'ivory-boucle', manage_inventory: true, allow_backorder: false, inventory_quantity: 0, options: [{ option_id: 'opt_material', value: 'ivory-boucle' }], calculated_price: { calculated_amount: 3495, currency_code: 'usd' } },
      { id: 'var_sage', title: 'sage-wool', manage_inventory: true, allow_backorder: false, inventory_quantity: 4, options: [{ option_id: 'opt_material', value: 'sage-wool' }], calculated_price: { calculated_amount: 3295.5, currency_code: 'usd' } },
    ],
    payload_product: payload,
  } as unknown as StoreProductWithContent;
}

const PAYLOAD_DOC = {
  id: 3,
  handle: 'arc-sofa',
  title: 'Arc Modular Sofa',
  designNote: 'A low modular sofa on a slim oak plinth.',
  gallery: [{ image: media('products/arc-sofa-packshot', 'Arc sofa on a plain backdrop') }],
  options: [{ id: 9, medusaId: 'opt_material', title: 'Upholstery' }],
  materials: [
    { key: 'ivory-boucle', name: 'Ivory bouclé', swatch: media('swatches/ivory-boucle', '') },
    { key: 'sage-wool', name: 'Sage wool', swatch: null },
  ],
  layout: [{ id: 'c1', blockType: 'content', heading: 'Made to order', body: 'Built in eight weeks.' }],
};

describe('productDetail', () => {
  it('reads title, description, gallery, blocks and option labels from Payload, and price, stock and variants from Medusa', () => {
    const detail = productDetail(medusaProduct(PAYLOAD_DOC), 'web');
    assert.equal(detail.contentSource, 'payload');
    assert.equal(detail.content.title, 'Arc Modular Sofa');
    assert.equal(detail.content.designNote, 'A low modular sofa on a slim oak plinth.');
    assert.deepEqual(detail.content.gallery, [{ kind: 'bundled', key: 'products/arc-sofa-packshot', alt: 'Arc sofa on a plain backdrop' }]);
    assert.deepEqual(detail.content.sections.map((s) => s.kind), ['content']);
    assert.equal(detail.options[0]!.title, 'Upholstery');
    assert.deepEqual(detail.options[0]!.values.map((v) => v.label), ['Ivory bouclé', 'Sage wool']);
    assert.deepEqual(detail.options[0]!.values[0]!.swatch, { kind: 'bundled', key: 'swatches/ivory-boucle', alt: '' });

    assert.deepEqual(detail.variants.map((v) => [v.id, v.price?.amount, v.stock, v.available]), [
      ['var_ivory', 349500, 0, false],
      ['var_sage', 329550, 4, true],
    ]);
    assert.deepEqual(detail.priceFrom, { amount: 329550, currency: 'USD' });
  });

  it("falls back to Medusa's title, description, images and option values when Payload has no published content", () => {
    const detail = productDetail(medusaProduct(null), 'app');
    assert.equal(detail.contentSource, 'medusa');
    assert.equal(detail.content.title, 'Arc Modular Sofa (Medusa)');
    assert.equal(detail.content.designNote, 'Medusa description');
    assert.deepEqual(detail.content.gallery, [{ kind: 'remote', url: 'https://cdn.atelier.test/arc.jpg', alt: 'Arc Modular Sofa (Medusa)' }]);
    assert.deepEqual(detail.content.dimensionsMm, { width: 2400, depth: 980, height: 720 });
    assert.deepEqual(detail.content.sections, []);
    assert.equal(detail.options[0]!.title, 'Material');
    assert.deepEqual(detail.options[0]!.values.map((v) => v.label), ['Ivory bouclé', 'Sage wool']);
    assert.deepEqual(detail.options[0]!.values[0]!.swatch, { kind: 'bundled', key: 'swatches/ivory-boucle', alt: '' });
    assert.equal(detail.variants[1]!.price?.amount, 329550, 'price and stock do not depend on Payload');
  });

  it('starts on a variant that can be bought, and finds the variant for a choice', () => {
    const detail = productDetail(medusaProduct(PAYLOAD_DOC), 'web');
    assert.deepEqual(defaultChoice(detail), { opt_material: 'sage-wool' });
    assert.equal(variantFor(detail, { opt_material: 'ivory-boucle' })?.id, 'var_ivory');
    assert.equal(variantFor(detail, { opt_material: 'walnut' }), null);
  });

  it('turns Medusa main-unit amounts into integer cents and refuses other currencies', () => {
    assert.deepEqual(moneyFromMedusa(1125.5, 'usd'), { amount: 112550, currency: 'USD' });
    assert.equal(moneyFromMedusa(10, 'eur'), null);
    assert.equal(moneyFromMedusa(undefined, 'usd'), null);
  });
});

describe('variant photography', () => {
  const tagged = {
    ...PAYLOAD_DOC,
    gallery: [
      { image: { url: 'https://cdn.atelier.test/ivory.jpg', alt: 'Ivory sofa' }, materialKey: 'ivory-boucle' },
      { image: { url: 'https://cdn.atelier.test/sage.jpg', alt: 'Sage sofa' }, materialKey: 'sage-wool' },
      { image: { url: 'https://cdn.atelier.test/shared.jpg', alt: 'Shared detail' } },
    ],
  };
  it('uses only the selected material photos plus shared images on web and native', () => {
    for (const surface of ['web', 'app'] as const) {
      const detail = productDetail(medusaProduct(tagged), surface);
      const sage = galleryForChoice(detail, { opt_material: 'sage-wool' });
      assert.deepEqual(sage.images.map((image) => image.alt), ['Sage sofa', 'Shared detail']);
      assert.equal(sage.finishPhotoCount, 1);
      assert.deepEqual(galleryForChoice(detail, { opt_material: 'ivory-boucle' }).images.map((image) => image.alt), ['Ivory sofa', 'Shared detail']);
      assert.deepEqual(galleryForChoice(detail, { opt_material: 'unknown' }).images.map((image) => image.alt), ['Shared detail']);
    }
  });
  it('switches Medusa variant images and keeps the shared room photograph', () => {
    const product = medusaProduct(null);
    const detail = productDetail({
      ...product, payload_product: {
        ...PAYLOAD_DOC, gallery: [{ image: { filename: 'arc-sofa-lifestyle.jpg', url: '/payload-api/media/file/arc-sofa-lifestyle.jpg' } }],
      },
      variants: product.variants!.map((variant) => ({ ...variant, images: [{ id: `image_${variant.id}`, rank: 0, url: `https://cdn.atelier.test/${variant.id}.jpg` }] })),
    }, 'web');
    for (const [finish, id] of [['sage-wool', 'var_sage'], ['ivory-boucle', 'var_ivory']] as const) {
      const gallery = galleryForChoice(detail, { opt_material: finish });
      assert.equal(gallery.finishPhotoCount, 1);
      assert.deepEqual(gallery.images.map((image) => image.kind === 'remote' && image.url),
        [`https://cdn.atelier.test/${id}.jpg`, '/api/catalog-photos/arc-sofa-lifestyle.jpg']);
    }
  });
  it('does not substitute another tagged finish when an exact photograph is absent', () => {
    const detail = productDetail(medusaProduct({ ...tagged, gallery: tagged.gallery.slice(0, 1) }), 'app');
    assert.deepEqual(galleryForChoice(detail, { opt_material: 'sage-wool' }), { images: [], finishPhotoCount: 0 });
  });
  it('keeps legacy shared galleries working', () => {
    const detail = productDetail(medusaProduct(PAYLOAD_DOC), 'web');
    assert.deepEqual(galleryForChoice(detail, defaultChoice(detail)), { images: detail.content.gallery, finishPhotoCount: 0 });
  });
});


describe('corrected lighting materials', () => {
  for (const [handle,value,label] of [
    ['orb-pendant','opal-glass','Opal glass'],
    ['kiln-wall-sconce','unglazed-ceramic','Unglazed ceramic'],
    ['trio-chandelier','opal-glass','Opal glass'],
  ] as const) {
    it('uses the physical option label without fabric or stone sample art for '+handle, () => {
      const product=medusaProduct(null);
      const first=product.variants![0]!;
      const detail=productDetail({
        ...product,handle,options:[{id:'opt_material',title:'Material',values:[{id:'v1',value}]}],
        variants:[{...first,options:[{option_id:'opt_material',value}]}],
      } as unknown as StoreProductWithContent,'app');
      assert.equal(detail.options[0]!.values[0]!.label,label);
      assert.equal(detail.options[0]!.values[0]!.swatch,null);
      assert.equal(variantFor(detail,{opt_material:value})?.id,first.id);
    });
  }
});

it('previews published finishes when Medusa is unconfigured and leaves ordering disabled', () => {
  const value = { id: 2, medusaId: 'optval_sage', value: 'sage-wool', option: { id: 9 } };
  const variant = { medusaId: 'var_sage', title: 'Sage wool', optionValues: [value] };
  const model = { status: 'approved', url: 'https://cdn.example.com/arc.glb' };
  const doc = { ...PAYLOAD_DOC, spatialModel: model, variants: [variant] };
  const detail = catalogProductDetail(doc, 'web', false)!;
  assert.equal(detail.content.model?.url, model.url);
  assert.equal(detail.options[0]?.values[0]?.label, 'Sage wool');
  const pick = variantFor(detail, defaultChoice(detail));
  assert.deepEqual(pick?.optionValueIds, ['optval_sage']);
  assert.equal(pick?.price, null);
  assert.equal(pick?.available, false);
  assert.equal(catalogProductDetail({ ...doc, spatialModel: { ...model, status: 'in-review' } }, 'web')?.content.model, null);
});

it('shows prices and purchasable finishes from the approved demo catalog when the server enables it', () => {
  const doc = { ...PAYLOAD_DOC, handle: 'arc-sofa', variants: [] };
  const detail = catalogProductDetail(doc, 'web', true)!;
  assert.equal(detail.catalogOnly, false);
  assert.deepEqual(detail.priceFrom, { amount: 349500, currency: 'USD' });
  const pick = variantFor(detail, defaultChoice(detail));
  assert.equal(pick?.id, 'demo:arc-sofa:ivory-boucle');
  assert.equal(pick?.available, true);
  assert.deepEqual(pick?.price, detail.priceFrom);
  const outsideDemo = catalogProductDetail(doc, 'web', false)!;
  assert.equal(outsideDemo.catalogOnly, true);
  assert.equal(outsideDemo.priceFrom, null);
});
