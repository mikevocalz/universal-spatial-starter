import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readRevalidateEnv } from '../env.ts';
import { pageTagsForChange, pageTagsForDelete, revalidatePageHooks, revalidateProductHooks, sendRevalidation, settledRevalidations, tagsForChange, tagsForDelete } from '../storefront/revalidate.ts';

const ENV = { url: 'https://shop.example.com/api/revalidate', secret: 'placeholder-revalidate-secret' };

type Call = { url: string; init: RequestInit };

function fakeFetch(answer: () => Promise<Response> = async () => new Response(null, { status: 200 })): { fetch: typeof fetch; calls: Call[] } {
  const calls: Call[] = [];
  const impl = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    return await answer();
  }) as typeof fetch;
  return { fetch: impl, calls };
}

function fakeLogger(): { warn: (obj: unknown, msg?: string) => void; lines: string[] } {
  const lines: string[] = [];
  return { warn: (obj, msg) => lines.push(`${msg ?? ''} ${JSON.stringify(obj)}`), lines };
}

describe('tagsForChange', () => {
  it('revalidates a publish, a published edit and an unpublish', () => {
    assert.deepEqual(tagsForChange({ handle: 'arc-sofa', _status: 'published' }, { handle: 'arc-sofa', _status: 'draft' }), ['product:arc-sofa', 'products']);
    assert.deepEqual(tagsForChange({ handle: 'arc-sofa', _status: 'published' }, { handle: 'arc-sofa', _status: 'published' }), ['product:arc-sofa', 'products']);
    assert.deepEqual(tagsForChange({ handle: 'arc-sofa', _status: 'draft' }, { handle: 'arc-sofa', _status: 'published' }), ['product:arc-sofa', 'products']);
  });

  it('includes the old handle when it changed', () => {
    assert.deepEqual(tagsForChange({ handle: 'arc-sofa-ii', _status: 'published' }, { handle: 'arc-sofa', _status: 'published' }), ['product:arc-sofa-ii', 'product:arc-sofa', 'products']);
  });

  it('skips draft-only saves and new drafts', () => {
    assert.equal(tagsForChange({ handle: 'arc-sofa', _status: 'draft' }, { handle: 'arc-sofa', _status: 'draft' }), undefined);
    assert.equal(tagsForChange({ handle: 'arc-sofa', _status: 'draft' }, undefined), undefined);
  });

  it('keeps the listing tag when the handle is missing', () => {
    assert.deepEqual(tagsForChange({ _status: 'published' }, {}), ['products']);
  });
});

describe('tagsForDelete', () => {
  it('always revalidates', () => {
    assert.deepEqual(tagsForDelete({ handle: 'arc-sofa', _status: 'draft' }), ['product:arc-sofa', 'products']);
  });
});

describe('sendRevalidation', () => {
  it('posts the tags with the secret header and a timeout', async () => {
    const { fetch, calls } = fakeFetch();
    await sendRevalidation(ENV, ['product:arc-sofa', 'products'], fetch, fakeLogger());
    assert.equal(calls.length, 1);
    const [{ url, init }] = calls as [Call];
    assert.equal(url, ENV.url);
    assert.equal(init.method, 'POST');
    assert.deepEqual(init.headers, { 'content-type': 'application/json', 'x-revalidate-secret': ENV.secret });
    assert.deepEqual(JSON.parse(String(init.body)), { tags: ['product:arc-sofa', 'products'] });
    assert.ok(init.signal instanceof AbortSignal);
  });

  it('warns without the secret when the storefront refuses or is unreachable, and never throws', async () => {
    for (const answer of [async () => new Response(null, { status: 401 }), async () => Promise.reject(new TypeError('fetch failed'))]) {
      const logger = fakeLogger();
      await sendRevalidation(ENV, ['products'], fakeFetch(answer).fetch, logger);
      assert.equal(logger.lines.length, 1);
      assert.ok(!logger.lines[0]!.includes(ENV.secret), logger.lines[0]);
    }
  });
});

describe('revalidateProductHooks', () => {
  const req = (context: Record<string, unknown> = {}) => ({ context, payload: { logger: fakeLogger() } }) as never;

  it('fires on publish without holding up the save, and on delete', async () => {
    const { fetch, calls } = fakeFetch();
    const hooks = revalidateProductHooks(() => ENV, fetch);
    const doc = { id: 1, handle: 'arc-sofa', _status: 'published' };
    assert.equal(await hooks.afterChange({ doc, previousDoc: { ...doc, _status: 'draft' }, req: req() } as never), doc);
    assert.equal(await hooks.afterDelete({ doc, id: 1, req: req() } as never), doc);
    await settledRevalidations();
    assert.equal(calls.length, 2);
  });

  it('does nothing unconfigured, for drafts, or when the context turns it off', async () => {
    const { fetch, calls } = fakeFetch();
    const published = { handle: 'arc-sofa', _status: 'published' };
    await revalidateProductHooks(() => undefined, fetch).afterChange({ doc: published, previousDoc: published, req: req() } as never);
    const hooks = revalidateProductHooks(() => ENV, fetch);
    await hooks.afterChange({ doc: { ...published, _status: 'draft' }, previousDoc: { ...published, _status: 'draft' }, req: req() } as never);
    await hooks.afterChange({ doc: published, previousDoc: published, req: req({ disableRevalidate: true }) } as never);
    await settledRevalidations();
    assert.equal(calls.length, 0);
  });
});

describe('page tags', () => {
  it('names the page by slug on publish, unpublish and slug change', () => {
    assert.deepEqual(pageTagsForChange({ slug: 'home', _status: 'published' }, { slug: 'home', _status: 'draft' }), ['page:home']);
    assert.deepEqual(pageTagsForChange({ slug: 'home', _status: 'draft' }, { slug: 'home', _status: 'published' }), ['page:home']);
    assert.deepEqual(pageTagsForChange({ slug: 'collection-soft-forms', _status: 'published' }, { slug: 'soft-forms', _status: 'published' }), ['page:collection-soft-forms', 'page:soft-forms']);
  });

  it('skips drafts and slugless pages; deletes always count', () => {
    assert.equal(pageTagsForChange({ slug: 'home', _status: 'draft' }, { slug: 'home', _status: 'draft' }), undefined);
    assert.equal(pageTagsForChange({ _status: 'published' }, undefined), undefined);
    assert.deepEqual(pageTagsForDelete({ slug: 'home', _status: 'draft' }), ['page:home']);
  });

  it('posts page:<slug> when a merchant publishes', async () => {
    const { fetch, calls } = fakeFetch();
    const hooks = revalidatePageHooks(() => ENV, fetch);
    const doc = { id: 7, slug: 'home', _status: 'published' };
    const req = { context: {}, payload: { logger: fakeLogger() } } as never;
    assert.equal(await hooks.afterChange({ doc, previousDoc: { ...doc, _status: 'draft' }, req } as never), doc);
    await settledRevalidations();
    assert.deepEqual(JSON.parse(String(calls[0]?.init.body)), { tags: ['page:home'] });
  });
});

describe('readRevalidateEnv', () => {
  it('needs both values', () => {
    assert.equal(readRevalidateEnv({}), undefined);
    assert.equal(readRevalidateEnv({ STOREFRONT_REVALIDATE_URL: ENV.url }), undefined);
    assert.equal(readRevalidateEnv({ REVALIDATE_SECRET: ENV.secret }), undefined);
    assert.deepEqual(readRevalidateEnv({ STOREFRONT_REVALIDATE_URL: ENV.url, REVALIDATE_SECRET: ` ${ENV.secret} ` }), ENV);
  });

  it('refuses a URL that is not http(s), or not https in production, without echoing the secret', () => {
    for (const env of [
      { STOREFRONT_REVALIDATE_URL: 'not a url', REVALIDATE_SECRET: ENV.secret },
      { STOREFRONT_REVALIDATE_URL: 'ftp://shop.example.com/x', REVALIDATE_SECRET: ENV.secret },
      { STOREFRONT_REVALIDATE_URL: 'http://shop.example.com/x', REVALIDATE_SECRET: ENV.secret, NODE_ENV: 'production' },
    ]) {
      assert.throws(() => readRevalidateEnv(env), (error: Error) => /STOREFRONT_REVALIDATE_URL/.test(error.message) && !error.message.includes(ENV.secret));
    }
  });
});
