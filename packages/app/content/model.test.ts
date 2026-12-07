// The typed model the native Shop tab and product screen render, from the
// REST JSON Payload answers (shape checked against the live API in
// packages/payload/src/__tests__/content.integration.test.ts).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { fetchPage, fetchProduct } from './load.ts';
import { finishMorphTarget, approvedModel, imageRef, pageView, productView, type PageView, type Section } from './model.ts';

const media = (id: number, key: string | null, alt: string, url = '') => ({ id, alt, starterAsset: key, url });
const row = (moduleId: string, size: string, image: unknown, dominant = false) => ({ id: `row-${moduleId}`, moduleId, size, dominant, title: moduleId, body: `${moduleId} body`, image, action: { label: `See ${moduleId}`, href: `/products/${moduleId}` } });

const HOME = {
  id: 1,
  title: 'Shop',
  slug: 'home',
  surface: 'both',
  _status: 'published',
  hero: { impact: 'high', heading: 'Furniture made to stay', body: 'Built to order.', media: media(9, 'heroes/home-hero', 'A limewashed room'), action: { label: 'Shop the Soft Forms collection', href: '/products/arc-sofa' } },
  layout: [
    {
      id: 'b1',
      blockType: 'bento',
      register: 'B1',
      heading: 'From the collections',
      modules: [
        row('room', '7x2', media(1, 'products/arc-sofa-lifestyle', 'Arc sofa in a room'), true),
        row('daybed', '5x1', media(2, null, 'Daybed', 'https://cdn.atelier.test/drift.jpg')),
        row('material', '5x1', 7),
        row('walnut', '4x1', media(4, 'products/form-lounge-chair-packshot', 'Form chair')),
        row('dining', '8x1', media(5, 'heroes/collection-dining-hero', 'Terra table')),
      ],
    },
    { id: 'rail', blockType: 'productRail', heading: 'Six pieces to start with', products: [{ id: 3, handle: 'arc-sofa', title: 'Arc Modular Sofa', collection: 'Soft Forms', gallery: [{ image: media(1, 'products/arc-sofa-packshot', 'Arc sofa') }] }, 12] },
    { id: 'cta', blockType: 'cta', heading: 'Delivered to the room', body: 'Two people carry it in.', action: { label: 'Visit the showroom', href: '/showroom' } },
    { id: 'm', blockType: 'model', heading: 'Turn it around', model: 44 },
    { id: 'x', blockType: 'archive', heading: 'Not built here' },
  ],
};

const kinds = (page: PageView | null) => page?.sections.map((s: Section) => s.kind);

describe('pageView', () => {
  it('gives the app the same sections as the web, in the merchant order', () => {
    const app = pageView(HOME, 'app');
    const web = pageView(HOME, 'web');
    assert.deepEqual(kinds(app), ['bento', 'productRail', 'cta']);
    assert.deepEqual(app, web);
    const bento = app!.sections[0]!;
    assert.ok(bento.kind === 'bento');
    assert.deepEqual(bento.modules.map((m) => [m.id, m.compactOrder, `${m.span.cols}x${m.span.rows}`, m.dominant]), [
      ['room', 1, '7x2', true],
      ['daybed', 2, '5x1', false],
      ['material', 3, '5x1', false],
      ['walnut', 4, '4x1', false],
      ['dining', 5, '8x1', false],
    ]);
    // A bundled photograph, a CDN one, and an id the read left unpopulated.
    assert.deepEqual(bento.modules.map((m) => m.image?.kind ?? null), ['bundled', 'remote', null, 'bundled', 'bundled']);
  });

  it('drops what cannot be drawn: an unpopulated model, an unknown block, a rail product it only has the id of', () => {
    const app = pageView(HOME, 'app')!;
    const rail = app.sections.find((s) => s.kind === 'productRail');
    assert.ok(rail?.kind === 'productRail');
    assert.deepEqual(rail.products.map((p) => p.handle), ['arc-sofa']);
    assert.equal(app.sections.some((s) => s.kind === 'model'), false);
  });

  it('leaves out a bento that breaks the register instead of drawing it wrong', () => {
    const broken = { ...HOME, layout: [{ ...HOME.layout[0], modules: (HOME.layout[0] as { modules: object[] }).modules.slice(0, 3) }] };
    assert.deepEqual(kinds(pageView(broken, 'app')), []);
  });

  it('keeps a page off the surface it is not published for', () => {
    assert.equal(pageView({ ...HOME, surface: 'web' }, 'app'), null);
    assert.ok(pageView({ ...HOME, surface: 'app' }, 'app'));
    assert.equal(pageView({ ...HOME, surface: 'app' }, 'web'), null);
  });
});

describe('approvedModel', () => {
  const model = { id: 44, title: 'Arc', status: 'approved', url: 'https://cdn.atelier.test/spatial-models/model-a.glb', scale: 1.02, position: { x: 0, y: 0.01, z: 0 }, rotation: { x: 0, y: 90, z: 0 }, materialSlots: [{ name: 'Upholstery' }] };

  it('reads an approved model with its placement', () => {
    assert.deepEqual(approvedModel(model), { id: '44', title: 'Arc', url: model.url, scale: 1.02, position: [0, 0.01, 0], rotation: [0, 90, 0], materialSlots: ['Upholstery'] });
  });

  it('passes usable GLB dimensions to the inline preview and ignores incomplete measurements', () => {
    const boundsMm = { width: 860, height: 760, depth: 860 };
    assert.deepEqual(approvedModel({ ...model, boundsMm })?.boundsMm, boundsMm);
    assert.equal(approvedModel({ ...model, boundsMm: { ...boundsMm, depth: 0 } })?.boundsMm, undefined);
  });

  it('refuses a model in review, one without a CDN file, and a bare id', () => {
    assert.equal(approvedModel({ ...model, status: 'in-review' }), null);
    assert.equal(approvedModel({ ...model, url: '' }), null);
    assert.equal(approvedModel(44), null);
  });
});

describe('productView', () => {
  it('reads the gallery, materials and model a product screen draws', () => {
    const view = productView(
      {
        handle: 'arc-sofa',
        title: 'Arc Modular Sofa',
        collection: 'Soft Forms',
        designNote: 'A curved modular sofa.',
        dimensionsMm: { width: 2900, depth: 1300, height: 700 },
        gallery: [{ image: media(1, 'products/arc-sofa-packshot', 'Arc') }, { image: 5 }],
        materials: [{ key: 'ivory-boucle', name: 'Ivory bouclé', swatch: media(8, 'swatches/ivory-boucle', 'Ivory') }, { key: 'teak', name: 'Teak', swatch: null }],
        spatialModel: { status: 'in-review', url: 'https://cdn.atelier.test/x.glb' },
        arPlacement: 'floor',
        layout: [],
      },
      'app',
    );
    assert.equal(view?.gallery.length, 1);
    assert.deepEqual(view?.materials.map((m) => [m.key, m.swatch?.kind ?? null]), [['ivory-boucle', 'bundled'], ['teak', null]]);
    assert.equal(view?.model, null);
    assert.deepEqual(view?.dimensionsMm, { width: 2900, depth: 1300, height: 700 });
  });

  it('only trusts https CDN URLs and known bundled keys', () => {
    assert.equal(imageRef({ alt: 'x', url: 'http://cdn.example/a.jpg' }), null);
    assert.equal(imageRef({ alt: 'x', starterAsset: 'products/not-a-key' }), null);
  });
});

describe('fetchPage and fetchProduct', () => {
  const answer = (status: number, body: unknown) => async () => new Response(JSON.stringify(body), { status });

  it('asks the REST API for the published document two levels deep', async () => {
    const urls: string[] = [];
    const load = await fetchPage('https://atelier.test/', 'home', 'app', async (url) => {
      urls.push(url);
      return new Response(JSON.stringify({ docs: [HOME] }));
    });
    assert.deepEqual(urls, ['https://atelier.test/payload-api/pages?where[slug][equals]=home&depth=2&limit=1&draft=false']);
    assert.equal(load.state, 'ready');
  });

  it('tells "nothing published" apart from "could not check"', async () => {
    assert.deepEqual(await fetchPage('https://atelier.test', 'home', 'app', answer(200, { docs: [] })), { state: 'missing' });
    assert.deepEqual(await fetchPage('https://atelier.test', 'home', 'app', answer(500, {})), { state: 'error' });
    assert.deepEqual(await fetchProduct('https://atelier.test', 'arc-sofa', 'app', async () => { throw new TypeError('offline'); }), { state: 'error' });
  });
});

describe('links', () => {
  const withAction = (href: string) => pageView({ ...HOME, layout: [{ id: 'c', blockType: 'cta', heading: 'Go', action: { label: 'Go', href } }] }, 'web')!.sections;

  it('keeps store paths and drops anything that would leave the site', () => {
    assert.equal(withAction('/showroom').length, 1);
    for (const href of ['//evil.example', '/\\evil.example', 'https://evil.example', 'javascript:alert(1)', 'showroom']) {
      assert.deepEqual(withAction(href), [], href);
    }
  });
});

it('activates only the named finish geometry authored in a shared GLB', () => {
  const slots = ['bench_structure', 'seat_surface', 'finish_oatmeal_linen'];
  assert.equal(finishMorphTarget(slots, { material: 'oatmeal-linen' }), 'finish_oatmeal_linen');
  assert.equal(finishMorphTarget(slots, { material: 'walnut' }), undefined);
  assert.equal(finishMorphTarget(['upholstery'], { material: 'oatmeal-linen' }), undefined);
});
