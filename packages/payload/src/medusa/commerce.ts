// `GET /payload-api/products/:id/commerce`: live price and stock for the
// product document's read-only Medusa panel (Prompt 3, M3;
// admin/MedusaCommercePanel.tsx). Payload never stores either (Prompt 3,
// law 2); this endpoint asks Medusa each time the panel opens.
//
// It reads Medusa's Store API with the web channel's publishable key, the
// same key and the same names M2's customer link uses (MEDUSA_BACKEND_URL,
// MEDUSA_PUBLISHABLE_KEY). The key is public by design and read-only, so
// Payload holds no Medusa admin credential. The panel therefore shows what a
// shopper sees: a draft product, or one outside the web channel, reads as
// "not on sale" (docs/evidence/M3/DECISIONS.md, D2). The browser calls this
// endpoint, never Medusa.
//
// Store API routes used: GET /store/regions and GET /store/products/:id with
// `region_id` and `fields` (@medusajs/medusa dist/api/store/products/[id]/route.js;
// `calculated_price` needs a region, `inventory_quantity` needs the `+` field,
// as Medusa's "Retrieve product variant's inventory" storefront guide does).
import { APIError, type Endpoint, type PayloadRequest } from 'payload';
import { STAFF_ROLES, userHasRole } from '../access/roles.ts';
import { clean, type Env } from '../env.ts';

const PRIVATE = { 'Cache-Control': 'private, no-store' } as const;
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: PRIVATE });

/** At most this many regions are priced; ATELIER sells in one today (apps/medusa/src/scripts/seed.ts). */
const MAX_REGIONS = 6;
const TIMEOUT_MS = 8_000;

export interface MedusaStoreEnv {
  /** Medusa's server origin, for example https://commerce.atelier.example. */
  backendUrl: string;
  /** The web channel's publishable key (pk_...). Public by design. */
  publishableKey: string;
  /** Medusa Admin's base URL, for the link back. Defaults to `<backendUrl>/app`. */
  adminUrl: string;
}

function httpUrl(value: string, name: string): URL {
  const url = new URL(value);
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error(`${name} must be an http(s) URL.`);
  return url;
}

/** All three values, or `undefined` when this deployment has no Medusa yet. */
export function readMedusaStoreEnv(env: Env): MedusaStoreEnv | undefined {
  const backendUrl = clean(env.MEDUSA_BACKEND_URL);
  const publishableKey = clean(env.MEDUSA_PUBLISHABLE_KEY);
  if (backendUrl === undefined || publishableKey === undefined) return undefined;
  const origin = httpUrl(backendUrl, 'MEDUSA_BACKEND_URL').origin;
  const admin = clean(env.MEDUSA_ADMIN_URL);
  return {
    backendUrl: origin,
    publishableKey,
    adminUrl: (admin ? httpUrl(admin, 'MEDUSA_ADMIN_URL').toString() : `${origin}/app`).replace(/\/+$/, ''),
  };
}

export type VariantCommerce = {
  id: string;
  title: string | null;
  sku: string | null;
  /** One price per region, in the currency's main unit (Medusa v2 amounts). */
  prices: { region: string; currency_code: string; amount: number }[];
  /** Units Medusa can sell now, or null when Medusa does not track this variant's stock. */
  inventory_quantity: number | null;
  allow_backorder: boolean;
};

export type CommerceStatus =
  | { state: 'not_configured' }
  /** The document has no Medusa id yet. */
  | { state: 'not_linked' }
  /** Medusa answered, but shoppers cannot buy the product: a draft, or not in the web channel. */
  | { state: 'not_on_sale'; medusa_admin_url: string }
  | { state: 'live'; medusa_admin_url: string; variants: VariantCommerce[]; checked_at: string };

type StoreRegion = { id: string; name: string; currency_code: string };
type StoreVariant = {
  id: string;
  title?: string | null;
  sku?: string | null;
  manage_inventory?: boolean | null;
  allow_backorder?: boolean | null;
  inventory_quantity?: number | null;
  calculated_price?: { calculated_amount?: number | null; currency_code?: string | null } | null;
};

/** Thrown when Medusa cannot be reached or answers with an error other than 404. */
export class MedusaUnavailableError extends Error {}

async function storeGet<T>(env: MedusaStoreEnv, path: string, fetchImpl: typeof fetch): Promise<T | undefined> {
  let response: Response;
  try {
    response = await fetchImpl(`${env.backendUrl}${path}`, {
      headers: { 'x-publishable-api-key': env.publishableKey, accept: 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      redirect: 'error',
    });
  } catch (error) {
    throw new MedusaUnavailableError(`Medusa is unreachable: ${(error as Error).message}`);
  }
  if (response.status === 404) return undefined;
  if (!response.ok) throw new MedusaUnavailableError(`Medusa answered ${response.status} to GET ${path.split('?')[0]}`);
  return (await response.json()) as T;
}

/** Live price and stock for one Medusa product, as a shopper on the web channel sees them. */
export async function fetchCommerceStatus(env: MedusaStoreEnv, medusaId: string, fetchImpl: typeof fetch = fetch): Promise<CommerceStatus> {
  const medusa_admin_url = `${env.adminUrl}/products/${encodeURIComponent(medusaId)}`;
  const regions = (await storeGet<{ regions: StoreRegion[] }>(env, `/store/regions?fields=id,name,currency_code&limit=${MAX_REGIONS}`, fetchImpl))?.regions ?? [];
  const fields = encodeURIComponent('id,variants.id,variants.title,variants.sku,variants.manage_inventory,variants.allow_backorder,+variants.inventory_quantity,*variants.calculated_price');
  const path = (region?: StoreRegion) => `/store/products/${encodeURIComponent(medusaId)}?fields=${fields}${region ? `&region_id=${encodeURIComponent(region.id)}` : ''}`;

  // One read per region: Medusa prices a product for one region at a time.
  const reads = regions.length > 0 ? regions : [undefined];
  const answers = await Promise.all(reads.map((region) => storeGet<{ product: { variants?: StoreVariant[] | null } }>(env, path(region), fetchImpl)));
  if (answers.some((answer) => answer === undefined)) return { state: 'not_on_sale', medusa_admin_url };

  const byId = new Map<string, VariantCommerce>();
  answers.forEach((answer, index) => {
    const region = reads[index];
    for (const variant of answer!.product.variants ?? []) {
      const row = byId.get(variant.id) ?? {
        id: variant.id,
        title: variant.title ?? null,
        sku: variant.sku ?? null,
        prices: [],
        inventory_quantity: variant.manage_inventory === false ? null : (variant.inventory_quantity ?? 0),
        allow_backorder: variant.allow_backorder === true,
      };
      const price = variant.calculated_price;
      if (region && typeof price?.calculated_amount === 'number') {
        row.prices.push({ region: region.name, currency_code: price.currency_code ?? region.currency_code, amount: price.calculated_amount });
      }
      byId.set(variant.id, row);
    }
  });
  const variants = [...byId.values()].sort((a, b) => (a.title ?? '').localeCompare(b.title ?? ''));
  return { state: 'live', medusa_admin_url, variants, checked_at: new Date().toISOString() };
}

/** Width, length and height as Medusa holds them for a product (ATELIER stores millimetres). */
export type MedusaDimensions = { width: number | null; length: number | null; height: number | null };

const SCALE_TIMEOUT_MS = 3_000;
const num = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);

/**
 * The product's dimensions in Medusa, for the scale check (Prompt 3, M6).
 * Product-level values win; a product without them takes its first variant
 * that has all three. Undefined when Medusa does not sell the product to the
 * web channel. Throws {@link MedusaUnavailableError} when Medusa is down.
 */
export async function fetchMedusaDimensions(env: MedusaStoreEnv, medusaId: string, fetchImpl: typeof fetch = fetch): Promise<MedusaDimensions | undefined> {
  const fields = encodeURIComponent('id,width,length,height,variants.id,variants.width,variants.length,variants.height');
  const timed: typeof fetch = (input, init) => fetchImpl(input, { ...init, signal: AbortSignal.timeout(SCALE_TIMEOUT_MS) });
  type Dims = { width?: unknown; length?: unknown; height?: unknown };
  const body = await storeGet<{ product: Dims & { variants?: Dims[] | null } }>(env, `/store/products/${encodeURIComponent(medusaId)}?fields=${fields}`, timed);
  if (!body) return undefined;
  const read = (d: Dims): MedusaDimensions => ({ width: num(d.width), length: num(d.length), height: num(d.height) });
  const complete = (d: MedusaDimensions) => d.width !== null && d.length !== null && d.height !== null;
  const own = read(body.product);
  if (complete(own)) return own;
  return (body.product.variants ?? []).map(read).find(complete) ?? own;
}

/** The endpoint, mounted on the products collection. Staff only; customers never see stock. */
export function commerceEndpoint(readEnv: () => MedusaStoreEnv | undefined, fetchImpl: typeof fetch = fetch): Endpoint {
  return {
    path: '/:id/commerce',
    method: 'get',
    handler: async (req: PayloadRequest) => {
      if (!userHasRole(req.user, STAFF_ROLES)) throw new APIError('Sign in with a staff account to see price and stock.', 403);
      const id = req.routeParams?.id;
      if (typeof id !== 'string' && typeof id !== 'number') throw new APIError('Not found.', 404);
      // As the signed-in staff member, drafts included, so access rules still apply.
      const doc = (await req.payload
        .findByID({ collection: 'products' as never, id, depth: 0, draft: true, overrideAccess: false, user: req.user, req, select: { medusaId: true } as never })
        .catch(() => null)) as { medusaId?: string | null } | null;
      if (!doc) throw new APIError('Not found.', 404);
      const env = readEnv();
      if (!env) return json({ state: 'not_configured' } satisfies CommerceStatus);
      if (!doc.medusaId) return json({ state: 'not_linked' } satisfies CommerceStatus);
      try {
        return json(await fetchCommerceStatus(env, doc.medusaId, fetchImpl));
      } catch (error) {
        if (!(error instanceof MedusaUnavailableError)) throw error;
        req.payload.logger.warn(`medusa: commerce panel for ${doc.medusaId}: ${error.message}`);
        return json({ message: 'Medusa did not answer. Try again in a minute.' }, 502);
      }
    },
  };
}
