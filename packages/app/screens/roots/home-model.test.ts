import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { availableHomeMaterials, fetchHome, hasShowroomAction, matchesHomeMaterial } from './home-model.ts';

const origin = 'https://atelier.test/';
const card = (handle: string, title: string) => ({ handle, title, collection: 'Soft Forms' });
const rail = (id: string, products: ReturnType<typeof card>[]) => ({ id, blockType: 'productRail', heading: 'Featured pieces', products });
const showroom = { id: 'tour', blockType: 'cta', heading: 'In the showroom', action: { label: 'Explore this room', href: '/showroom/reading-room' } };
const cms = {
  title: 'Atelier', slug: 'home', _status: 'published', surface: 'both',
  layout: [
    rail('lead', [card('daybed', 'Drift Daybed'), card('sofa', 'Arc Sofa'), card('offline', 'Barrel Chair'), card('gone', 'Archived Chair')]),
    showroom,
    rail('extras', [card('gone', 'Archived Chair')]),
    rail('also', [card('daybed', 'Drift Daybed'), card('bad-response', 'Wrong Item')]),
  ],
};

const source = (doc: object) => async () => Response.json({ docs: [doc] });

describe('Atelier editorial Home', () => {
  it('keeps the Payload selection and ordering but renders only products resolved in Medusa', async () => {
    const calls: string[] = [];
    const result = await fetchHome(origin, 'app', async (handle) => {
      calls.push(handle);
      if (handle === 'offline') throw new Error('Store unavailable');
      if (handle === 'gone') return null;
      if (handle === 'bad-response') return { handle: 'different-item' };
      return { handle };
    }, async (url, init) => {
      const parsed = new URL(url instanceof Request ? url.url : url);
      assert.equal(parsed.pathname, '/payload-api/pages');
      assert.equal(parsed.searchParams.get('where[slug][equals]'), 'home');
      assert.equal(parsed.searchParams.get('depth'), '2');
      assert.equal(parsed.searchParams.get('draft'), 'false');
      assert.equal(init?.credentials, 'omit');
      return Response.json({ docs: [cms] });
    });

    assert.equal(result.state, 'ready');
    assert.equal(result.value.incompleteFeaturedProducts, true);
    assert.deepEqual(calls, ['daybed', 'sofa', 'offline', 'gone', 'bad-response']);
    const { page } = result.value;
    assert.deepEqual(page.sections.map((section) => section.key), ['lead', 'tour', 'also']);
    const lead = page.sections[0];
    assert.ok(lead?.kind === 'productRail');
    assert.deepEqual(lead.products.map(({ title }) => title), ['Drift Daybed', 'Arc Sofa']);
    assert.equal(hasShowroomAction(page), true);
  });

  it('distinguishes no published page from an unavailable CMS without reading Medusa', async () => {
    const unexpected = async () => assert.fail('Medusa must not run if no applicable editorial page was read');
    assert.deepEqual(await fetchHome(origin, 'app', unexpected, source({ ...cms, surface: 'web' })), { state: 'missing' });
    assert.deepEqual(await fetchHome(origin, 'web', unexpected, async () => Response.json({ docs: [] })), { state: 'missing' });
    assert.deepEqual(await fetchHome(origin, 'web', unexpected, async () => new Response(null, { status: 503 })), { state: 'error' });
  });

  it('allows a collection-only edit and does not treat similarly named routes as Showroom', async () => {
    const cmsWithoutShowroom = {
      ...cms,
      layout: [{ ...showroom, action: { label: 'Browse furniture', href: '/showroom-notes' } }],
    };
    const result = await fetchHome(origin, 'web', async () => assert.fail('No authored product rails'), source(cmsWithoutShowroom));
    assert.equal(result.state, 'ready');
    assert.equal(hasShowroomAction(result.value.page), false);
    assert.equal(result.value.incompleteFeaturedProducts, false);
  });
});


it('offers only real, pictured finishes and filters the authored pieces without inventing stock or prices', () => {
  const sofa = { handle: 'sofa', materialValues: ['sage-wool', 'ivory-boucle', 'not-a-fabric'] };
  const chair = { handle: 'chair', materialValues: ['sage-wool'] };
  assert.deepEqual(availableHomeMaterials([sofa, chair]).map(({ id }) => id), ['ivory-boucle', 'sage-wool']);
  assert.deepEqual([sofa, chair].filter((offer) => matchesHomeMaterial(offer, 'ivory-boucle')).map(({ handle }) => handle), ['sofa']);
  assert.equal(matchesHomeMaterial(chair, null), true);
});

it('reuses published rail product details from the home response and leaves shallow cards to the resolver', async () => {
  const full = { ...card('sofa', 'Arc Sofa'), _status: 'published', variants: [], options: [] };
  const partial = card('table', 'Terra Table');
  const calls: string[] = [];
  const result = await fetchHome(origin, 'web', async (handle, embedded) => {
    if (embedded) assert.deepEqual(embedded, full);
    else calls.push(handle);
    return { handle };
  }, source({ ...cms, layout: [rail('lead', [full, partial])] }));
  assert.equal(result.state, 'ready');
  assert.deepEqual(calls, ['table']);
});
