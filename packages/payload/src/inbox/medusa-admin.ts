// The Medusa Admin calls behind Inbox quotes (W8). Quotes are Medusa draft
// orders, as M4 decided (docs/evidence/M4/DECISIONS.md, row 10): the core
// routes POST /admin/draft-orders and POST /admin/draft-orders/:id/convert-to-order
// that apps/medusa/integration-tests/http/commerce.spec.ts ("quotes")
// exercises. Nothing here prices anything; Medusa does.
//
// Auth is a Medusa secret API key sent as HTTP Basic, the scheme Medusa's
// API key guide documents (https://docs.medusajs.com/resources/commerce-modules/api-key/concepts,
// "send it with HTTP Basic authentication"). MEDUSA_ADMIN_API_KEY is
// server-only (src/env.ts refuses it under a public prefix) and is never
// logged or returned.
import { clean, type Env } from '../env.ts';

const TIMEOUT_MS = 10_000;

export interface MedusaAdminEnv {
  backendUrl: string;
  apiKey: string;
  /** The region quotes are priced in; the first region when unset. */
  regionId: string | undefined;
  /** The sales channel the order is placed in; Medusa's default when unset. */
  salesChannelId: string | undefined;
}

/** All of it, or `undefined` when this deployment has not configured quotes. */
export function readMedusaAdminEnv(env: Env): MedusaAdminEnv | undefined {
  const backendUrl = clean(env.MEDUSA_BACKEND_URL);
  const apiKey = clean(env.MEDUSA_ADMIN_API_KEY);
  if (backendUrl === undefined || apiKey === undefined) return undefined;
  const url = new URL(backendUrl);
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('MEDUSA_BACKEND_URL must be an http(s) URL.');
  return { backendUrl: url.origin, apiKey, regionId: clean(env.MEDUSA_QUOTE_REGION_ID), salesChannelId: clean(env.MEDUSA_QUOTE_SALES_CHANNEL_ID) };
}

/** Medusa could not be reached, or refused the call. `status` is Medusa's, when it answered. */
export class MedusaAdminError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
  }
}

async function call<T>(env: MedusaAdminEnv, method: 'GET' | 'POST' | 'DELETE', path: string, body?: unknown, fetchImpl: typeof fetch = fetch): Promise<T> {
  let response: Response;
  try {
    response = await fetchImpl(`${env.backendUrl}${path}`, {
      method,
      headers: { authorization: `Basic ${env.apiKey}`, accept: 'application/json', ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      redirect: 'error',
    });
  } catch (error) {
    throw new MedusaAdminError(`Medusa is unreachable: ${(error as Error).message}`);
  }
  if (!response.ok) {
    // Medusa's own message helps staff ("variant not in channel"); its body never holds the key.
    const detail = await response
      .json()
      .then((data: { message?: unknown }) => (typeof data?.message === 'string' ? data.message.slice(0, 300) : ''))
      .catch(() => '');
    throw new MedusaAdminError(`Medusa answered ${response.status} to ${method} ${path.split('?')[0]}${detail ? `: ${detail}` : ''}`, response.status);
  }
  return (await response.json()) as T;
}

export interface DraftOrder {
  id: string;
  status: string;
  customer_id: string | null;
  currency_code: string;
  total: number;
  items: { title: string; quantity: number; unit_price: number; variant_id: string | null }[];
}

const DRAFT_FIELDS = 'id,status,customer_id,currency_code,total,*items';

async function regionFor(env: MedusaAdminEnv, fetchImpl: typeof fetch): Promise<string> {
  if (env.regionId) return env.regionId;
  const { regions } = await call<{ regions: { id: string }[] }>(env, 'GET', '/admin/regions?limit=1&fields=id', undefined, fetchImpl);
  const region = regions[0];
  if (!region) throw new MedusaAdminError('Medusa has no region to price the quote in.');
  return region.id;
}

/** Creates the draft order for a quote, for the customer's Medusa account (M2's users.medusaCustomerId). */
export async function createDraftOrder(
  env: MedusaAdminEnv,
  input: { customerId: string; email: string; items: { variantId: string; quantity: number }[] },
  fetchImpl: typeof fetch = fetch,
): Promise<DraftOrder> {
  const region_id = await regionFor(env, fetchImpl);
  const { draft_order } = await call<{ draft_order: DraftOrder }>(
    env,
    'POST',
    `/admin/draft-orders?fields=${encodeURIComponent(DRAFT_FIELDS)}`,
    {
      email: input.email,
      customer_id: input.customerId,
      region_id,
      ...(env.salesChannelId ? { sales_channel_id: env.salesChannelId } : {}),
      items: input.items.map((item) => ({ variant_id: item.variantId, quantity: item.quantity })),
    },
    fetchImpl,
  );
  return draft_order;
}

export async function retrieveDraftOrder(env: MedusaAdminEnv, id: string, fetchImpl: typeof fetch = fetch): Promise<DraftOrder> {
  const { draft_order } = await call<{ draft_order: DraftOrder }>(env, 'GET', `/admin/draft-orders/${encodeURIComponent(id)}?fields=${encodeURIComponent(DRAFT_FIELDS)}`, undefined, fetchImpl);
  return draft_order;
}

/** Turns the draft into an order (M4's convert-to-order). The order keeps the draft's id. */
export async function convertDraftOrder(env: MedusaAdminEnv, id: string, fetchImpl: typeof fetch = fetch): Promise<{ id: string; display_id: number | null }> {
  const { order } = await call<{ order: { id: string; display_id?: number | null } }>(env, 'POST', `/admin/draft-orders/${encodeURIComponent(id)}/convert-to-order`, {}, fetchImpl);
  return { id: order.id, display_id: order.display_id ?? null };
}

/**
 * The order a converted draft became, or `undefined` when there is none.
 * Medusa keeps the draft's id for the order (M4's quotes test: `order.id ===
 * draft.id`), so an accept that converted but failed to record it can be
 * recovered by id.
 */
export async function retrieveOrder(env: MedusaAdminEnv, id: string, fetchImpl: typeof fetch = fetch): Promise<{ id: string; display_id: number | null; customer_id: string | null } | undefined> {
  try {
    const { order } = await call<{ order: { id: string; display_id?: number | null; customer_id?: string | null } }>(
      env,
      'GET',
      `/admin/orders/${encodeURIComponent(id)}?fields=${encodeURIComponent('id,display_id,customer_id')}`,
      undefined,
      fetchImpl,
    );
    return { id: order.id, display_id: order.display_id ?? null, customer_id: order.customer_id ?? null };
  } catch (error) {
    if (error instanceof MedusaAdminError && error.status === 404) return undefined;
    throw error;
  }
}

/** Removes a draft that will never be accepted. Best effort: a failure is reported to the caller to log. */
export async function deleteDraftOrder(env: MedusaAdminEnv, id: string, fetchImpl: typeof fetch = fetch): Promise<void> {
  await call<unknown>(env, 'DELETE', `/admin/draft-orders/${encodeURIComponent(id)}`, undefined, fetchImpl);
}
