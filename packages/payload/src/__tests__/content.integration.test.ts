// The W5 done-when paths against a real Postgres, through the same request
// handler apps/web mounts at /payload-api:
//
// 1. A merchandiser with no code access edits the home page, reorders its
//    bento, publishes, and the page the web and the app read changes.
// 2. A merchandiser swaps a product's 3D model, approves it, and the product
//    the storefront reads carries the new model on the next read.
//
// Bunny Storage and CDN are replaced by an in-memory store at the fetch
// boundary, so uploads run the real hooks. Same throwaway-database rules as
// integration.test.ts; node --test runs the files one at a time
// (--test-concurrency=1) because both drop the "payload" schema.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { Payload } from 'payload';
import { pageView, productView, type Section } from '@acme/app/content/model';
import { glbFixture } from './glb-fixture.ts';
import { applyTestEnv, TEST_ENV } from './load-config.ts';

const databaseUrl = process.env.ATELIER_TEST_DATABASE_URL;
const ORIGIN = TEST_ENV.BETTER_AUTH_URL;
const CDN = 'https://cdn.atelier.test';

function assertThrowaway(url: string): void {
  const parsed = new URL(url);
  const local = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(parsed.hostname);
  if (!local || !/_test$/.test(parsed.pathname)) {
    throw new Error(`ATELIER_TEST_DATABASE_URL must name a local database ending in _test; got host ${parsed.hostname}, database ${parsed.pathname}.`);
  }
}

type Jar = Map<string, string>;

describe('storefront content on Postgres', { skip: databaseUrl === undefined ? 'ATELIER_TEST_DATABASE_URL is not set' : false }, () => {
  let payload: Payload;
  let handlePayloadRequest: typeof import('../handler.ts').handlePayloadRequest;
  const bunny = new Map<string, Uint8Array>();
  const realFetch = globalThis.fetch;
  const jars: Record<'merchandiser' | 'designer' | 'customer', Jar> = { merchandiser: new Map(), designer: new Map(), customer: new Map() };

  async function call(path: string, init: { method?: string; body?: unknown; form?: FormData; jar?: Jar; apiKey?: string } = {}): Promise<Response> {
    const headers = new Headers({ origin: ORIGIN });
    if (init.apiKey !== undefined) headers.set('authorization', `service-accounts API-Key ${init.apiKey}`);
    if (init.body !== undefined) headers.set('content-type', 'application/json');
    if (init.jar !== undefined && init.jar.size > 0) headers.set('cookie', [...init.jar].map(([k, v]) => `${k}=${v}`).join('; '));
    const response = await handlePayloadRequest(
      new Request(`${ORIGIN}${path}`, {
        method: init.method ?? (init.body === undefined && init.form === undefined ? 'GET' : 'POST'),
        headers,
        ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : init.form !== undefined ? { body: init.form } : {}),
      }),
    );
    if (init.jar !== undefined) {
      for (const cookie of response.headers.getSetCookie()) {
        const [pair] = cookie.split(';');
        const at = pair!.indexOf('=');
        init.jar.set(pair!.slice(0, at), pair!.slice(at + 1));
      }
    }
    return response;
  }

  async function staff(role: 'merchandiser' | 'designer' | 'customer'): Promise<void> {
    const email = `${role}@atelier.test`;
    const signUp = await call('/payload-api/auth/sign-up/email', { body: { email, password: 'correct horse battery', name: role } });
    assert.equal(signUp.status, 200, await signUp.clone().text());
    if (role !== 'customer') {
      const { docs } = await payload.find({ collection: 'users', where: { email: { equals: email } }, overrideAccess: true });
      await payload.update({ collection: 'users', id: docs[0]!.id, data: { role } as never, overrideAccess: true });
    }
    const signIn = await call('/payload-api/auth/sign-in/email', { body: { email, password: 'correct horse battery' }, jar: jars[role] });
    assert.equal(signIn.status, 200);
  }

  /** The published home page as an anonymous visitor reads it over REST. */
  async function anonymousHome(): Promise<Record<string, unknown>> {
    const response = await call('/payload-api/pages?where[slug][equals]=home&depth=2&limit=1');
    assert.equal(response.status, 200);
    const { docs } = (await response.json()) as { docs: Record<string, unknown>[] };
    assert.equal(docs.length, 1);
    return docs[0]!;
  }

  async function anonymousProduct(handle: string): Promise<Record<string, unknown>> {
    const response = await call(`/payload-api/products?where[handle][equals]=${handle}&depth=2&limit=1`);
    assert.equal(response.status, 200);
    const { docs } = (await response.json()) as { docs: Record<string, unknown>[] };
    assert.equal(docs.length, 1);
    return docs[0]!;
  }

  const bentoOf = (sections: readonly Section[] | undefined) => {
    const bento = sections?.find((s) => s.kind === 'bento');
    assert.ok(bento && bento.kind === 'bento', 'the page has no bento section');
    return bento.modules.map((m) => `${m.id}:${m.compactOrder}`);
  };

  const glbForm = (glb: Uint8Array, data: Record<string, unknown>) => {
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(glb)], { type: 'model/gltf-binary' }), 'arc-sofa.glb');
    form.append('_payload', JSON.stringify(data));
    return form;
  };

  before(async () => {
    assertThrowaway(databaseUrl!);
    process.env.DATABASE_URL = databaseUrl!;
    process.env.BUNNY_STORAGE_ZONE = 'atelier-test';
    process.env.BUNNY_STORAGE_PASSWORD = 'test-only-storage-key';
    process.env.BUNNY_CDN_URL = CDN;
    applyTestEnv();
    // Bunny Storage at the fetch boundary; everything else goes out as usual.
    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      if (!url.hostname.endsWith('storage.bunnycdn.com')) return realFetch(input as never, init);
      const key = decodeURIComponent(url.pathname.replace(/^\/atelier-test\//, ''));
      if (init?.method === 'PUT') {
        bunny.set(key, new Uint8Array(init.body as Uint8Array));
        return new Response('', { status: 201 });
      }
      if (init?.method === 'DELETE') {
        for (const k of [...bunny.keys()]) if (k.startsWith(key)) bunny.delete(k);
        return new Response('', { status: 200 });
      }
      const body = bunny.get(key);
      return body ? new Response(new Uint8Array(body)) : new Response('', { status: 404 });
    }) as typeof fetch;

    const payloadModule = await import('payload');
    ({ handlePayloadRequest } = await import('../handler.ts'));
    const { default: built } = await import('../payload.config.ts');
    payload = await payloadModule.getPayload({ config: await built });
    const { sql } = await import('@payloadcms/db-postgres');
    const db = payload.db as unknown as { drizzle: { execute: (query: unknown) => Promise<unknown> } };
    await db.drizzle.execute(sql`DROP SCHEMA IF EXISTS "payload" CASCADE`);
    const { migrations } = await import('../migrations/index.ts');
    await payload.db.migrate({ migrations: migrations as never });

    const { seedContent } = await import('../seed/content.ts');
    // No Medusa here, so the seed writes the product documents itself.
    const first = await seedContent(payload, { catalogPhotos: false, products: 'create' });
    assert.deepEqual(first, { media: 24, materials: 12, products: 50, attached: 0, waiting: 0, pages: 5 });
    await staff('merchandiser');
    await staff('designer');
    await staff('customer');
  });

  after(async () => {
    globalThis.fetch = realFetch;
    await payload?.destroy();
  });

  it('seeds once: a second run creates nothing', async () => {
    const { seedContent } = await import('../seed/content.ts');
    assert.deepEqual(await seedContent(payload, { catalogPhotos: false, products: 'create' }), { media: 0, materials: 0, products: 0, attached: 0, waiting: 0, pages: 0 });
    // The bundled photographs went to Bunny under their own keys.
    assert.ok([...bunny.keys()].some((key) => key.endsWith('arc-sofa-lifestyle-1264.webp')));
  });

  it('serves the seeded home page to web and the app with the same bento', async () => {
    const home = await anonymousHome();
    const web = pageView(home, 'web');
    const app = pageView(home, 'app');
    assert.equal(web?.hero?.heading, 'Furniture made to stay');
    assert.deepEqual(bentoOf(web?.sections), ['room:1', 'material:2', 'daybed:3', 'walnut:4', 'dining:5']);
    assert.deepEqual(bentoOf(app?.sections), bentoOf(web?.sections));
    const room = web?.sections.find((s) => s.kind === 'bento');
    assert.ok(room?.kind === 'bento');
    assert.deepEqual(room.modules[0]!.image, { kind: 'bundled', key: 'products/arc-sofa-lifestyle', alt: 'Arc Modular Sofa in a room' });
    const rail = web?.sections.find((s) => s.kind === 'productRail');
    assert.equal(rail?.kind === 'productRail' && rail.products.length, 6);
  });

  it('lets a merchandiser reorder the bento as a draft, then publish it', async () => {
    const home = await anonymousHome();
    const bento = (home.layout as { blockType: string; modules: Record<string, unknown>[] }[]).find((b) => b.blockType === 'bento')!;
    // Swap the two 5x1 modules: the desktop grid still tiles, the phone order changes.
    const [room, material, daybed, ...rest] = bento.modules;
    const reordered = [room, daybed, material, ...rest].map((m) => ({ ...m!, image: (m!.image as { id: number }).id }));
    const layout = (home.layout as Record<string, unknown>[]).map((block) =>
      block.blockType === 'bento' ? { ...block, modules: reordered } : block.blockType === 'productRail' ? { ...block, products: (block.products as { id: number }[]).map((p) => p.id) } : block,
    );
    const heroMedia = ((home.hero as { media: { id: number } }).media).id;

    const draft = await call(`/payload-api/pages/${home.id}?draft=true`, { method: 'PATCH', jar: jars.merchandiser, body: { layout, hero: { ...(home.hero as object), media: heroMedia }, _status: 'draft' } });
    assert.equal(draft.status, 200, await draft.clone().text());
    // Visitors still see the published order.
    assert.deepEqual(bentoOf(pageView(await anonymousHome(), 'web')?.sections), ['room:1', 'material:2', 'daybed:3', 'walnut:4', 'dining:5']);

    const published = await call(`/payload-api/pages/${home.id}`, { method: 'PATCH', jar: jars.merchandiser, body: { layout, hero: { ...(home.hero as object), media: heroMedia }, _status: 'published' } });
    assert.equal(published.status, 200, await published.clone().text());
    const after = await anonymousHome();
    assert.deepEqual(bentoOf(pageView(after, 'web')?.sections), ['room:1', 'daybed:2', 'material:3', 'walnut:4', 'dining:5']);
    assert.deepEqual(bentoOf(pageView(after, 'app')?.sections), ['room:1', 'daybed:2', 'material:3', 'walnut:4', 'dining:5']);
  });

  it('refuses a bento that breaks the register, and a customer editing the page', async () => {
    const home = await anonymousHome();
    const bento = (home.layout as { blockType: string; modules: Record<string, unknown>[] }[]).find((b) => b.blockType === 'bento')!;
    const twoLeads = bento.modules.map((m) => ({ ...m, dominant: true, image: (m.image as { id: number }).id }));
    const layout = [{ ...bento, modules: twoLeads }];
    const refused = await call(`/payload-api/pages/${home.id}`, { method: 'PATCH', jar: jars.merchandiser, body: { layout } });
    assert.equal(refused.status, 400);
    assert.match(await refused.text(), /exactly one module must be dominant/);

    const customer = await call(`/payload-api/pages/${home.id}`, { method: 'PATCH', jar: jars.customer, body: { title: 'Mine now' } });
    assert.equal(customer.status, 403);
    const anonymous = await call(`/payload-api/pages/${home.id}`, { method: 'PATCH', body: { title: 'Mine now' } });
    assert.equal(anonymous.status, 403);
  });

  it('shows a product model only once it is approved, and the swapped model after approval', async () => {
    const product = await anonymousProduct('arc-sofa');
    assert.equal(productView(product, 'web')?.model, null);

    // A designer uploads the model; it starts in review.
    const upload = await call('/payload-api/spatial-models', {
      jar: jars.designer,
      form: glbForm(glbFixture({ sizeM: [2.9, 0.7, 1.3], materials: ['Upholstery', 'Plinth'] }), { title: 'Arc Modular Sofa' }),
    });
    assert.equal(upload.status, 201, await upload.clone().text());
    const model = ((await upload.json()) as { doc: { id: number; status: string; url: string; materialSlots: { name: string }[]; boundsMm: { width: number } } }).doc;
    assert.equal(model.status, 'in-review');
    assert.deepEqual(model.materialSlots.map((s) => s.name), ['Upholstery', 'Plinth']);
    assert.equal(model.boundsMm.width, 2900);
    assert.ok(model.url.startsWith(`${CDN}/spatial-models/model-`));

    // The merchandiser assigns it and maps a material option onto a slot.
    const bouclé = (await payload.find({ collection: 'materials' as never, where: { key: { equals: 'ivory-boucle' } }, overrideAccess: true })).docs[0] as { id: number };
    // M6 keys mappings by the actual synced Medusa option-value ID, not the
    // human-readable material key. Seed through the same service account.
    const apiKey = `test-only-${'m'.repeat(40)}`;
    await payload.create({ collection: 'service-accounts', data: { name: 'Model sync fixture', enableAPIKey: true, apiKey } as never, overrideAccess: true });
    const option = await call('/payload-api/product-options', { apiKey, body: { medusaId: 'opt_model_fixture', title: 'Material' } });
    assert.equal(option.status, 201, await option.clone().text());
    const optionId = ((await option.json()) as { doc: { id: number } }).doc.id;
    const optionValue = 'optval_model_boucle';
    const value = await call('/payload-api/option-values', { apiKey, body: { medusaId: optionValue, value: 'ivory-boucle', option: optionId } });
    assert.equal(value.status, 201, await value.clone().text());
    const synced = await call(`/payload-api/products/${product.id}`, { method: 'PATCH', apiKey, body: { options: [optionId], _status: 'published' } });
    assert.equal(synced.status, 200, await synced.clone().text());
    const badSlot = await call(`/payload-api/products/${product.id}`, { method: 'PATCH', jar: jars.merchandiser, body: { spatialModel: model.id, materialMappings: [{ optionValue, material: bouclé.id, slot: 'Cushion' }] } });
    assert.equal(badSlot.status, 400);
    const badSlotBody = (await badSlot.json()) as { errors: { data: { errors: { message: string }[] } }[] };
    assert.match(badSlotBody.errors[0]!.data.errors[0]!.message, /^The model has no material named "Cushion"\. Its materials are: Upholstery, Plinth\.$/);
    const assigned = await call(`/payload-api/products/${product.id}`, { method: 'PATCH', jar: jars.merchandiser, body: { spatialModel: model.id, materialMappings: [{ optionValue, material: bouclé.id, slot: 'Upholstery' }], _status: 'published' } });
    assert.equal(assigned.status, 200, await assigned.clone().text());
    // Staff see the scale check on the edit screen: the model matches 2900 x 700 x 1300.
    const staffRead = (await (await call(`/payload-api/products/${product.id}`, { jar: jars.merchandiser })).json()) as { modelFit: string };
    assert.match(staffRead.modelFit, /matches them within 2%/);
    // Still in review, so customers see no model, and not the staff scale check either.
    const inReview = await anonymousProduct('arc-sofa');
    assert.equal(productView(inReview, 'web')?.model, null);
    assert.equal(inReview.modelFit, undefined);

    // Customers cannot approve, and neither can the designer who built it; the merchandiser can.
    assert.equal((await call(`/payload-api/spatial-models/${model.id}`, { method: 'PATCH', jar: jars.customer, body: { status: 'approved' } })).status, 403);
    await call(`/payload-api/spatial-models/${model.id}`, { method: 'PATCH', jar: jars.designer, body: { status: 'approved' } });
    assert.equal(((await payload.findByID({ collection: 'spatial-models' as never, id: model.id, overrideAccess: true })) as unknown as { status: string }).status, 'in-review');
    const approve = await call(`/payload-api/spatial-models/${model.id}`, { method: 'PATCH', jar: jars.merchandiser, body: { status: 'approved' } });
    assert.equal(approve.status, 200, await approve.clone().text());
    const first = productView(await anonymousProduct('arc-sofa'), 'app')?.model;
    assert.equal(first?.url, model.url);
    assert.deepEqual(first?.materialSlots, ['Upholstery', 'Plinth']);

    // The designer replaces the file: a fresh URL, back in review, scale and credit kept.
    await payload.update({ collection: 'spatial-models' as never, id: model.id, data: { scale: 1, credit: { author: 'ATELIER studio' } } as never, overrideAccess: true });
    const replace = await call(`/payload-api/spatial-models/${model.id}`, {
      method: 'PATCH',
      jar: jars.designer,
      form: glbForm(glbFixture({ sizeM: [2.9, 0.7, 1.3], materials: ['Upholstery', 'Plinth'], triangles: 2 }), {}),
    });
    assert.equal(replace.status, 200, await replace.clone().text());
    const replaced = ((await replace.json()) as { doc: { status: string; url: string; triangles: number; credit: { author: string } } }).doc;
    assert.equal(replaced.status, 'in-review');
    assert.notEqual(replaced.url, model.url);
    assert.equal(replaced.triangles, 2);
    assert.equal(replaced.credit.author, 'ATELIER studio');
    assert.equal(productView(await anonymousProduct('arc-sofa'), 'web')?.model, null);

    assert.equal((await call(`/payload-api/spatial-models/${model.id}`, { method: 'PATCH', jar: jars.merchandiser, body: { status: 'approved' } })).status, 200);
    const swapped = productView(await anonymousProduct('arc-sofa'), 'web')?.model;
    assert.equal(swapped?.url, replaced.url);
    // The old file leaves Bunny once the replacement has committed; the new one is there.
    const { settledBunnyDeletes } = await import('../storage/bunnyMedia.ts');
    await settledBunnyDeletes();
    const key = (url: string) => decodeURIComponent(new URL(url).pathname.slice(1));
    assert.equal(bunny.has(key(model.url)), false);
    assert.equal(bunny.has(key(replaced.url)), true);
  });

  it('keeps version history to staff, and serves no GraphQL', async () => {
    const home = await anonymousHome();
    const product = await anonymousProduct('arc-sofa');
    for (const path of [`/payload-api/pages/versions?where[parent][equals]=${home.id}`, `/payload-api/products/versions?where[parent][equals]=${product.id}`]) {
      const anonymous = await call(path);
      assert.equal(anonymous.status, 403, path);
      const customer = await call(path, { jar: jars.customer });
      assert.equal(customer.status, 403, path);
      const staff = (await (await call(path, { jar: jars.merchandiser })).json()) as { totalDocs: number };
      assert.ok(staff.totalDocs > 0, path);
    }
    // GraphQL is not mounted on either host (handler.ts serves REST only), so
    // versionsPages and versionsProducts are unreachable; their resolvers use
    // the same readVersions rule, checked in access-matrix.test.ts.
    const graphql = await call('/payload-api/graphql', { body: { query: '{ versionsPages { totalDocs } }' } });
    assert.equal(graphql.status, 404);
  });

  it('accepts raster photographs only', async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>');
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(svg)], { type: 'image/svg+xml' }), 'logo.svg');
    form.append('_payload', JSON.stringify({ alt: 'Logo' }));
    const refused = await call('/payload-api/media', { jar: jars.merchandiser, form });
    assert.equal(refused.status, 400, await refused.clone().text());
    const html = new FormData();
    html.append('file', new Blob(['<script>alert(1)</script>'], { type: 'text/html' }), 'x.html');
    html.append('_payload', JSON.stringify({ alt: 'Page' }));
    assert.equal((await call('/payload-api/media', { jar: jars.merchandiser, form: html })).status, 400);
    const { docs } = await payload.find({ collection: 'media', where: { alt: { in: ['Logo', 'Page'] } }, overrideAccess: true });
    assert.equal(docs.length, 0);
  });

  it('keeps drafts and unapproved models out of anonymous reads', async () => {
    const drafts = (await (await call('/payload-api/products?where[_status][equals]=draft&limit=100')).json()) as { totalDocs: number };
    assert.equal(drafts.totalDocs, 0);
    const staffDrafts = (await (await call('/payload-api/products?draft=true&where[_status][equals]=draft&limit=100', { jar: jars.merchandiser })).json()) as { totalDocs: number };
    assert.equal(staffDrafts.totalDocs, 44);
    const glb = Buffer.from(glbFixture({ sizeM: [1, 1, 1], materials: [] }));
    await payload.create({ collection: 'spatial-models' as never, data: { title: 'Unreviewed', notes: 'Back legs float' } as never, file: { data: glb, name: 'x.glb', size: glb.byteLength, mimetype: 'model/gltf-binary' }, overrideAccess: true });
    const models = (await (await call('/payload-api/spatial-models?limit=100')).json()) as { docs: { title: string; status: string; notes?: unknown }[] };
    assert.deepEqual(models.docs.map((m) => [m.title, m.status, m.notes]), [['Arc Modular Sofa', 'approved', undefined]]);
    const staffModels = (await (await call('/payload-api/spatial-models?limit=100&sort=id', { jar: jars.designer })).json()) as { docs: { title: string; notes?: unknown }[] };
    assert.deepEqual(staffModels.docs.map((m) => [m.title, m.notes ?? null]), [['Arc Modular Sofa', null], ['Unreviewed', 'Back legs float']]);
  });

  it('gates only the premium showroom presentation, not its public shopping page', async () => {
    const arc = await anonymousProduct('arc-sofa');
    const hero = (await payload.find({ collection: 'media', limit: 1, overrideAccess: true })).docs[0]!;
    for (const [slug, premium, published] of [['fixture-standard', false, true], ['fixture-premium', true, true], ['fixture-draft', true, false]] as const) {
      const room = await payload.create({
        collection: 'showroom-rooms',
        data: { title: 'Fixture room', slug, summary: 'A public shopping room with one piece.', hero: hero.id, premium, pieces: [Number(arc.id)], tour: [{ heading: 'By the window', body: 'See the sofa.', image: hero.id }], _status: published ? 'published' : 'draft' },
        draft: !published,
        overrideAccess: true,
      });
      assert.equal(room.slug, slug);
    }
    const presentation = (slug: string, jar?: Jar) => call(`/payload-api/showroom-rooms/presentation/${slug}`, { jar });
    assert.equal((await presentation('fixture-standard')).status, 200);
    assert.equal((await presentation('fixture-draft')).status, 404);
    assert.equal((await presentation('fixture-premium')).status, 401);
    assert.equal((await presentation('fixture-premium', jars.customer)).status, 403);
    const publicPage = await call('/payload-api/showroom-rooms?where[slug][equals]=fixture-premium&depth=2&draft=false');
    assert.equal(publicPage.status, 200);
    const { docs } = await publicPage.json() as { docs: { pieces: { handle: string }[]; tour: { heading: string }[] }[] };
    assert.equal(docs[0]?.pieces[0]?.handle, 'arc-sofa');
    assert.equal(docs[0]?.tour[0]?.heading, 'By the window');

    const buyer = (await payload.find({ collection: 'users', where: { email: { equals: 'customer@atelier.test' } }, overrideAccess: true })).docs[0]!;
    await payload.create({ collection: 'entitlements', data: { user: buyer.id, entitlementId: 'studio_plus', source: 'admin', active: true, expiresAt: new Date(Date.now() + 86_400_000).toISOString() }, overrideAccess: true });
    const granted = await presentation('fixture-premium', jars.customer);
    assert.equal(granted.status, 200);
    assert.equal(granted.headers.get('cache-control'), 'private, no-store, max-age=0');
    const view = await granted.json() as { pieces: { key: string }[] };
    assert.equal(view.pieces[0]?.key, 'arc-sofa');
  });

  describe('the Medusa sync service account (M1)', () => {
    const apiKey = `test-only-${'k'.repeat(40)}`;
    let productId: number | string;

    before(async () => {
      await payload.create({ collection: 'service-accounts', data: { name: 'Medusa sync', enableAPIKey: true, apiKey } as never, overrideAccess: true });
    });

    const sync = (path: string, init: { method?: string; body?: unknown } = {}) => call(path, { ...init, apiKey });

    it('creates a product as a draft with its variants, which nobody else may do', async () => {
      const option = await sync('/payload-api/product-options', { body: { medusaId: 'opt_test', title: 'Material' } });
      assert.equal(option.status, 201, await option.clone().text());
      const optionId = ((await option.json()) as { doc: { id: number } }).doc.id;
      const value = await sync('/payload-api/option-values', { body: { medusaId: 'optval_test', value: 'ivory-boucle', option: optionId } });
      assert.equal(value.status, 201);
      const valueId = ((await value.json()) as { doc: { id: number } }).doc.id;

      const data = { medusaId: 'prod_test', title: 'Sync Test Chair', handle: 'sync-test-chair', options: [optionId], variants: [{ title: 'Ivory', medusaId: 'variant_test', optionValues: [valueId] }] };
      // The guide's query flag opens nothing (law 5).
      for (const jar of [jars.merchandiser, jars.customer, undefined]) {
        const refused = await call('/payload-api/products?is_from_medusa=true&draft=true', { body: { ...data, handle: 'refused-chair' }, jar });
        assert.equal(refused.status, 403);
      }
      assert.equal((await call('/payload-api/product-options?is_from_medusa=true', { body: { medusaId: 'opt_x', title: 'X' }, jar: jars.merchandiser })).status, 403);

      const created = await sync('/payload-api/products?draft=true', { body: data });
      assert.equal(created.status, 201, await created.clone().text());
      const doc = ((await created.json()) as { doc: { id: number; _status: string } }).doc;
      assert.equal(doc._status, 'draft');
      productId = doc.id;
    });

    it('keeps an editor from changing variants, options, the handle or the Medusa id', async () => {
      const response = await call(`/payload-api/products/${productId}?draft=true`, {
        method: 'PATCH',
        jar: jars.merchandiser,
        body: { designNote: 'Edited in Payload.', medusaId: 'prod_forged', handle: 'forged-handle', options: [], variants: [{ title: 'Added by an editor', medusaId: 'variant_forged' }] },
      });
      assert.equal(response.status, 200, await response.clone().text());
      const stored = (await payload.findByID({ collection: 'products', id: productId, draft: true, depth: 0, overrideAccess: true })) as unknown as Record<string, unknown>;
      assert.equal(stored.designNote, 'Edited in Payload.');
      assert.equal(stored.medusaId, 'prod_test');
      assert.equal(stored.handle, 'sync-test-chair');
      assert.equal((stored.options as unknown[]).length, 1);
      assert.deepEqual((stored.variants as { medusaId: string }[]).map((v) => v.medusaId), ['variant_test']);
    });

    it('keeps the Medusa fields when an editor restores an older version', async () => {
      // v1 has the first handle; the sync then moves it.
      const moved = await sync(`/payload-api/products/${productId}?draft=true`, { method: 'PATCH', body: { handle: 'sync-test-chair-moved' } });
      assert.equal(moved.status, 200, await moved.clone().text());
      const versions = (await (await call(`/payload-api/products/versions?where[parent][equals]=${productId}&sort=createdAt&depth=0`, { jar: jars.merchandiser })).json()) as { docs: { id: string; version: { handle: string } }[] };
      const first = versions.docs.find((v) => v.version.handle === 'sync-test-chair');
      assert.ok(first, 'the first version is listed');
      const restored = await call(`/payload-api/products/versions/${first.id}?draft=true`, { method: 'POST', jar: jars.merchandiser });
      assert.equal(restored.status, 200, await restored.clone().text());
      const stored = (await payload.findByID({ collection: 'products', id: productId, draft: true, depth: 0, overrideAccess: true })) as unknown as Record<string, unknown>;
      assert.equal(stored.handle, 'sync-test-chair-moved');
      assert.equal(stored.medusaId, 'prod_test');
      assert.deepEqual((stored.variants as { medusaId: string }[]).map((v) => v.medusaId), ['variant_test']);
      assert.equal((stored.options as unknown[]).length, 1);
    });

    it('lets only the service account delete a product', async () => {
      for (const jar of [jars.merchandiser, jars.designer, jars.customer, undefined]) {
        assert.equal((await call(`/payload-api/products/${productId}`, { method: 'DELETE', jar })).status, 403);
      }
      assert.equal((await sync(`/payload-api/products/${productId}`, { method: 'DELETE' })).status, 200);
    });

    it('gives the service account no staff or customer powers', async () => {
      assert.equal((await sync('/payload-api/users')).status, 403);
      assert.equal((await sync('/payload-api/service-accounts')).status, 403);
      assert.equal((await sync('/payload-api/pages', { body: { title: 'x', slug: 'x' } })).status, 403);
      assert.equal((await sync('/payload-api/wishlists')).status, 403);
      // A wrong key is no account at all.
      assert.equal((await call('/payload-api/products?draft=true', { body: { medusaId: 'p', title: 'p', handle: 'p' }, apiKey: 'wrong-key' })).status, 403);
    });

    // Payload behaviour the Medusa sync depends on: a plain (non-draft) PATCH
    // publishes the latest draft merged with the patch. So when an editor has a
    // draft pending, the sync writes the published and the draft versions
    // separately (apps/medusa/src/workflows/steps/sync-payload-documents.ts).
    it('publishes a pending draft with any non-draft write', async () => {
      const [published] = (await payload.find({ collection: 'products', where: { _status: { equals: 'published' } }, limit: 1, overrideAccess: true })).docs as unknown as { id: number; designNote: string }[];
      const note = published!.designNote;
      const draft = await call(`/payload-api/products/${published!.id}?draft=true`, { method: 'PATCH', jar: jars.merchandiser, body: { designNote: 'A draft the editor has not published.' } });
      assert.equal(draft.status, 200);
      const write = await sync(`/payload-api/products/${published!.id}`, { method: 'PATCH', body: { medusaId: `prod_${published!.id}` } });
      assert.equal(write.status, 200, await write.clone().text());
      const live = (await payload.findByID({ collection: 'products', id: published!.id, depth: 0, overrideAccess: true })) as unknown as { designNote: string; medusaId: string };
      assert.equal(live.medusaId, `prod_${published!.id}`);
      assert.notEqual(live.designNote, note);
      assert.equal(live.designNote, 'A draft the editor has not published.');
    });
  });

  it('rolls Studio+, Inbox and Showroom migrations down and up again', async () => {
    const { migrations } = await import('../migrations/index.ts');
    const names = ['_w7_room_layout_showroom', '_inbox_and_consultations', '_w9_studio_plus'];
    const path = names.map((suffix) => migrations.find((migration) => migration.name.endsWith(suffix))!);
    const drizzle = (payload.db as unknown as { drizzle: { execute: (query: unknown) => Promise<{ rows: { found: boolean }[] }> } }).drizzle;
    const { sql } = await import('@payloadcms/db-postgres');
    const present = async (query: unknown) => (await drizzle.execute(query)).rows[0]?.found;
    const schema = async () => [
      await present(sql`SELECT to_regclass('payload.showroom_rooms') IS NOT NULL AS found`),
      await present(sql`SELECT to_regclass('payload.conversations') IS NOT NULL AS found`),
      await present(sql`SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'payload' AND table_name = 'room_projects' AND column_name = 'lighting_hour') AS found`),
    ];
    assert.deepEqual(await schema(), [true, true, true]);
    for (const migration of [...path].reverse()) await migration.down({ db: drizzle, payload, req: {} } as never);
    assert.deepEqual(await schema(), [false, false, false]);
    for (const migration of path) await migration.up({ db: drizzle, payload, req: {} } as never);
    assert.deepEqual(await schema(), [true, true, true]);
  });

  it('serves the seeded route pages with their bento modules bound to sources', async () => {
    const found = await payload.find({ collection: 'pages' as never, where: { slug: { in: ['spaces', 'showroom', 'account', 'studio-plus'] } }, depth: 2, overrideAccess: false });
    const bySlug = new Map((found.docs as unknown as { slug: string }[]).map((doc) => [doc.slug, doc]));
    const expected = { spaces: 'room-latest', showroom: 'showroom-room', account: 'order-current', 'studio-plus': 'editorial' } as const;
    for (const [slug, lead] of Object.entries(expected)) {
      const view = pageView(bySlug.get(slug), 'app');
      const bento = view?.sections[0];
      assert.equal(bento?.kind, 'bento', slug);
      if (bento?.kind !== 'bento') continue;
      assert.equal(bento.modules.find((m) => m.dominant)?.binding.source, lead, slug);
      assert.equal(bento.modules.length, 5, slug);
    }
  });

  it('rolls the bento sources migration down and up again', async () => {
    const { migrations } = await import('../migrations/index.ts');
    const migration = migrations.find((m) => m.name.endsWith('_bento_sources'))!;
    const drizzle = (payload.db as unknown as { drizzle: { execute: (query: unknown) => Promise<{ rows: { n: number }[] }> } }).drizzle;
    const { sql } = await import('@payloadcms/db-postgres');
    const columns = async () =>
      Number(
        (
          await drizzle.execute(
            sql`SELECT count(*)::int AS n FROM information_schema.columns WHERE table_schema = 'payload' AND table_name IN ('pages_blocks_bento_modules', '_pages_v_blocks_bento_modules') AND column_name IN ('source', 'source_position', 'compact_order', 'product_id')`,
          )
        ).rows[0]?.n,
      );
    assert.equal(await columns(), 8);
    await migration.down({ db: drizzle, payload, req: {} } as never);
    assert.equal(await columns(), 0);
    await migration.up({ db: drizzle, payload, req: {} } as never);
    assert.equal(await columns(), 8);
  });

  it('rolls the M1 and W5 migrations down and up again', async () => {
    const { migrations } = await import('../migrations/index.ts');
    const w5 = migrations.find((m) => m.name.endsWith('_storefront_content'))!;
    // M1 builds on W5's tables, and M5 brings back the bags_rels table M1's
    // down() alters, so the order down is M5, M1, W5, and up the reverse.
    const m1 = migrations.find((m) => m.name.endsWith('_service_accounts_and_product_sync'))!;
    const m5 = migrations.find((m) => m.name.endsWith('_m5_wishlists_drop_bags'))!;
    const drizzle = (payload.db as unknown as { drizzle: { execute: (q: unknown) => Promise<{ rows: unknown[] }> } }).drizzle;
    const { sql } = await import('@payloadcms/db-postgres');
    const table = async (name: string) => ((await drizzle.execute(sql.raw(`SELECT to_regclass('payload.${name}') AS t`))).rows[0] as { t: unknown }).t;
    await m5.down({ db: drizzle, payload, req: {} } as never);
    await m1.down({ db: drizzle, payload, req: {} } as never);
    assert.equal(await table('product_options'), null);
    assert.equal(await table('service_accounts'), null);
    assert.equal(await table('pages'), 'payload.pages');
    await w5.down({ db: drizzle, payload, req: {} } as never);
    assert.equal(await table('pages'), null);
    await w5.up({ db: drizzle, payload, req: {} } as never);
    assert.equal(await table('pages'), 'payload.pages');
    await m1.up({ db: drizzle, payload, req: {} } as never);
    assert.equal(await table('product_options'), 'payload.product_options');
    assert.equal(await table('service_accounts'), 'payload.service_accounts');
    await m5.up({ db: drizzle, payload, req: {} } as never);
    assert.equal(await table('wishlists'), 'payload.wishlists');
  });


});
