// The Medusa Admin calls behind Inbox quotes. Quotes are Medusa draft
// orders, made through the core
// POST /admin/draft-orders route that apps/medusa/integration-tests/http/commerce.spec.ts
// ("quotes") exercises, read back and removed with GET and DELETE
// /admin/draft-orders/:id. Nothing here prices anything; Medusa does.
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
  // A plain field, not a parameter property: Node strips types only.
  readonly status: number | undefined;

  constructor(message: string, status?: number) {
    super(message);
    this.status = status;
  }
}

/** A Medusa Admin API call with the server's key. Exported for read-only callers such as the CRM history (src/crm/medusa-history.ts). */
export async function medusaAdminCall<T>(env: MedusaAdminEnv, method: 'GET' | 'POST' | 'DELETE', path: string, body?: unknown, fetchImpl: typeof fetch = fetch): Promise<T> {
  let response: Response;
  try {
    response = await fetchImpl(`${env.backendUrl}${path}`, {
      method,
      headers: { authorization: `Basic ${env.apiKey}`, accept: 'application/json', ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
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
  const { regions } = await medusaAdminCall<{ regions: { id: string }[] }>(env, 'GET', '/admin/regions?limit=1&fields=id', undefined, fetchImpl);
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
  const { draft_order } = await medusaAdminCall<{ draft_order: DraftOrder }>(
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
  const { draft_order } = await medusaAdminCall<{ draft_order: DraftOrder }>(env, 'GET', `/admin/draft-orders/${encodeURIComponent(id)}?fields=${encodeURIComponent(DRAFT_FIELDS)}`, undefined, fetchImpl);
  return draft_order;
}

/** Removes a draft that will never be accepted. Best effort: a failure is reported to the caller to log. */
export async function deleteDraftOrder(env: MedusaAdminEnv, id: string, fetchImpl: typeof fetch = fetch): Promise<void> {
  await medusaAdminCall<unknown>(env, 'DELETE', `/admin/draft-orders/${encodeURIComponent(id)}`, undefined, fetchImpl);
}
