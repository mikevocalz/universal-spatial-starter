// fetchCommerceStatus and readMedusaStoreEnv against Store API answers shaped
// as Medusa 2.23.1 sends them. The same path runs against a real Medusa in
// apps/medusa/integration-tests/http/merchant-walkthrough.spec.ts.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { fetchCommerceStatus, type MedusaStoreEnv, readMedusaStoreEnv } from './commerce.ts';

// Split so no key-shaped literal sits in the source (push protection).
const PUBLISHABLE_KEY = 'pk_' + 'test_only';
const ENV: MedusaStoreEnv = { backendUrl: 'https://commerce.atelier.test', publishableKey: PUBLISHABLE_KEY, adminUrl: 'https://commerce.atelier.test/app' };

/** A Store API stand-in that records each request. */
function medusa(routes: Record<string, unknown>, seen: { url: string; headers: Headers }[] = []): typeof fetch {
  return (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input));
    seen.push({ url: url.toString(), headers: new Headers(init?.headers) });
    const key = `${url.pathname}${url.searchParams.get('region_id') ? `@${url.searchParams.get('region_id')}` : ''}`;
    if (!(key in routes)) return new Response('{"message":"Not found"}', { status: 404 });
    const body = routes[key];
    return typeof body === 'number' ? new Response('{}', { status: body }) : Response.json(body);
  }) as typeof fetch;
}

const variant = (amount: number, currency: string, extra: Record<string, unknown> = {}) => ({
  id: 'variant_1',
  title: 'Smoked oak',
  sku: 'HALDEN-OAK',
  manage_inventory: true,
  allow_backorder: false,
  inventory_quantity: 7,
  calculated_price: { calculated_amount: amount, currency_code: currency },
  ...extra,
});

describe('readMedusaStoreEnv', () => {
  it('needs both the backend URL and the key', () => {
    assert.equal(readMedusaStoreEnv({ MEDUSA_BACKEND_URL: 'https://c.test' }), undefined);
    assert.equal(readMedusaStoreEnv({ MEDUSA_PUBLISHABLE_KEY: 'pk_x' }), undefined);
  });
  it('defaults the admin link to /app on the backend origin', () => {
    assert.deepEqual(readMedusaStoreEnv({ MEDUSA_BACKEND_URL: 'https://c.test/some/path/', MEDUSA_PUBLISHABLE_KEY: 'pk_x' }), {
      backendUrl: 'https://c.test',
      publishableKey: 'pk_x',
      adminUrl: 'https://c.test/app',
    });
    assert.equal(readMedusaStoreEnv({ MEDUSA_BACKEND_URL: 'https://c.test', MEDUSA_PUBLISHABLE_KEY: 'pk_x', MEDUSA_ADMIN_URL: 'https://admin.c.test/app/' })?.adminUrl, 'https://admin.c.test/app');
  });
  it('refuses a URL that is not http(s)', () => {
    assert.throws(() => readMedusaStoreEnv({ MEDUSA_BACKEND_URL: 'javascript:alert(1)', MEDUSA_PUBLISHABLE_KEY: 'pk_x' }), /http\(s\)/);
    assert.throws(() => readMedusaStoreEnv({ MEDUSA_BACKEND_URL: 'https://c.test', MEDUSA_PUBLISHABLE_KEY: 'pk_x', MEDUSA_ADMIN_URL: 'file:///etc' }), /http\(s\)/);
  });
});

describe('fetchCommerceStatus', () => {
  it('prices every region and reads stock, with the publishable key only', async () => {
    const seen: { url: string; headers: Headers }[] = [];
    const status = await fetchCommerceStatus(
      ENV,
      'prod_1',
      medusa(
        {
          '/store/regions': { regions: [{ id: 'reg_us', name: 'United States', currency_code: 'usd' }, { id: 'reg_eu', name: 'Europe', currency_code: 'eur' }] },
          '/store/products/prod_1@reg_us': { product: { variants: [variant(640, 'usd')] } },
          '/store/products/prod_1@reg_eu': { product: { variants: [variant(590, 'eur')] } },
        },
        seen,
      ),
    );
    assert.equal(status.state, 'live');
    assert.ok(status.state === 'live');
    assert.equal(status.medusa_admin_url, 'https://commerce.atelier.test/app/products/prod_1');
    assert.deepEqual(status.variants, [
      {
        id: 'variant_1',
        title: 'Smoked oak',
        sku: 'HALDEN-OAK',
        prices: [
          { region: 'United States', currency_code: 'usd', amount: 640 },
          { region: 'Europe', currency_code: 'eur', amount: 590 },
        ],
        inventory_quantity: 7,
        allow_backorder: false,
      },
    ]);
    for (const request of seen) {
      assert.equal(request.headers.get('x-publishable-api-key'), PUBLISHABLE_KEY);
      assert.equal(request.headers.get('authorization'), null);
    }
    assert.ok(seen.some((r) => decodeURIComponent(r.url).includes('+variants.inventory_quantity')));
  });

  it('reports untracked stock as null rather than zero', async () => {
    const status = await fetchCommerceStatus(
      ENV,
      'prod_1',
      medusa({
        '/store/regions': { regions: [{ id: 'reg_us', name: 'United States', currency_code: 'usd' }] },
        '/store/products/prod_1@reg_us': { product: { variants: [variant(640, 'usd', { manage_inventory: false, inventory_quantity: undefined })] } },
      }),
    );
    assert.ok(status.state === 'live');
    assert.equal(status.variants[0]!.inventory_quantity, null);
  });

  it('calls a product shoppers cannot buy "not on sale"', async () => {
    const status = await fetchCommerceStatus(ENV, 'prod_draft', medusa({ '/store/regions': { regions: [{ id: 'reg_us', name: 'United States', currency_code: 'usd' }] } }));
    assert.deepEqual(status, { state: 'not_on_sale', medusa_admin_url: 'https://commerce.atelier.test/app/products/prod_draft' });
  });

  it('throws when Medusa fails, so the panel says it could not check', async () => {
    await assert.rejects(fetchCommerceStatus(ENV, 'prod_1', medusa({ '/store/regions': 500 })), /Medusa answered 500/);
    const down = (async () => {
      throw new TypeError('fetch failed');
    }) as typeof fetch;
    await assert.rejects(fetchCommerceStatus(ENV, 'prod_1', down), /Medusa is unreachable/);
  });
});
