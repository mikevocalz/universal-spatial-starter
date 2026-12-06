// A customer's orders and returns, read live from Medusa for the CRM profile.
// Medusa owns orders, returns and their amounts; Payload keeps only the
// immutable link (`users.medusaCustomerId`) and never stores a copy.
//
// Orders come from GET /admin/orders filtered by `customer_id`, returns from
// GET /admin/returns filtered by those orders' ids (Medusa 2.23
// dist/api/admin/orders/validators.js and admin/returns/validators.js). The
// call carries the server's Medusa secret key (inbox/medusa-admin.ts); the
// browser never talks to Medusa. Rows that do not belong to the customer are
// dropped even if Medusa returned them, so a wrong filter cannot leak another
// account's orders into this profile.
import type { MedusaAdminEnv } from '../inbox/medusa-admin.ts';
import { MedusaAdminError, medusaAdminCall } from '../inbox/medusa-admin.ts';

/** Orders shown per profile. */
export const ORDER_LIMIT = 20;
/** Returns read for those orders. */
export const RETURN_LIMIT = 50;

export const ORDER_FIELDS = 'id,display_id,status,created_at,currency_code,total,payment_status,fulfillment_status,customer_id';
export const RETURN_FIELDS = 'id,order_id,display_id,status,created_at,received_at,refund_amount';

export interface CrmOrder {
  id: string;
  displayId: number | null;
  status: string;
  paymentStatus: string | null;
  /** Staff link only: Medusa Admin still authenticates the user on navigation. */
  adminUrl: string | null;
  fulfillmentStatus: string | null;
  createdAt: string;
  currencyCode: string;
  /** Medusa's current total, in the currency's main unit. Read live, never stored. */
  total: number | null;
}

export interface CrmReturn {
  id: string;
  orderId: string;
  displayId: number | null;
  status: string;
  createdAt: string;
  receivedAt: string | null;
  refundAmount: number | null;
}

export type CommerceHistory =
  | { state: 'not_configured' }
  | { state: 'not_linked' }
  | { state: 'unavailable'; message: string }
  | { state: 'ok'; orders: CrmOrder[]; hasMoreOrders: boolean; returns: CrmReturn[] };

/** The orders query; pinned by a unit test and run against a real Medusa in apps/medusa's crm spec. */
export function ordersPath(customerId: string): string {
  const query = new URLSearchParams({ customer_id: customerId, limit: String(ORDER_LIMIT), offset: '0', order: '-created_at', fields: ORDER_FIELDS });
  return `/admin/orders?${query.toString()}`;
}

/** The returns query for a set of order ids. */
export function returnsPath(orderIds: readonly string[]): string {
  const query = new URLSearchParams();
  for (const id of orderIds) query.append('order_id[]', id);
  query.set('limit', String(RETURN_LIMIT));
  query.set('order', '-created_at');
  query.set('fields', RETURN_FIELDS);
  return `/admin/returns?${query.toString()}`;
}

const str = (value: unknown): string | null => (typeof value === 'string' && value !== '' ? value : null);
const num = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);

export function orderAdminUrl(backendUrl: string, orderId: string): string | null {
  if (!/^order_[a-z0-9]{1,128}$/i.test(orderId)) return null;
  let url: URL;
  try {
    url = new URL(backendUrl);
  } catch {
    return null;
  }
  if (url.username || url.password) return null;
  const loopback = url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (url.protocol !== 'https:' && !loopback) return null;
  return new URL(`/app/orders/${orderId}`, url.origin).href;
}


interface RawOrder {
  id?: unknown;
  display_id?: unknown;
  status?: unknown;
  payment_status?: unknown;
  fulfillment_status?: unknown;
  created_at?: unknown;
  currency_code?: unknown;
  total?: unknown;
  customer_id?: unknown;
}

interface RawReturn {
  id?: unknown;
  order_id?: unknown;
  display_id?: unknown;
  status?: unknown;
  created_at?: unknown;
  received_at?: unknown;
  refund_amount?: unknown;
}

/**
 * Reads the linked customer's recent orders and their returns. Never throws
 * for Medusa failures: the profile shows `unavailable` and the rest of the
 * CRM record still loads.
 */
export async function readCommerceHistory(
  env: MedusaAdminEnv | undefined,
  medusaCustomerId: unknown,
  { fetchImpl = fetch, onError }: { fetchImpl?: typeof fetch; onError?: (message: string) => void } = {},
): Promise<CommerceHistory> {
  if (env === undefined) return { state: 'not_configured' };
  const customerId = str(medusaCustomerId);
  if (customerId === null) return { state: 'not_linked' };
  try {
    const { orders = [], count } = await medusaAdminCall<{ orders?: RawOrder[]; count?: number }>(env, 'GET', ordersPath(customerId), undefined, fetchImpl);
    const own = orders.filter((order) => order.customer_id === customerId && str(order.id) !== null);
    const views: CrmOrder[] = own.map((order) => ({
      id: String(order.id),
      displayId: num(order.display_id),
      status: str(order.status) ?? 'unknown',
      paymentStatus: str(order.payment_status),
      adminUrl: orderAdminUrl(env.backendUrl, String(order.id)),
      fulfillmentStatus: str(order.fulfillment_status),
      createdAt: str(order.created_at) ?? '',
      currencyCode: (str(order.currency_code) ?? '').toLowerCase(),
      total: num(order.total),
    }));
    const ids = new Set(views.map((order) => order.id));
    let returns: CrmReturn[] = [];
    if (ids.size > 0) {
      const answer = await medusaAdminCall<{ returns?: RawReturn[] }>(env, 'GET', returnsPath([...ids]), undefined, fetchImpl);
      returns = (answer.returns ?? [])
        .filter((ret) => typeof ret.order_id === 'string' && ids.has(ret.order_id) && str(ret.id) !== null)
        .map((ret) => ({
          id: String(ret.id),
          orderId: String(ret.order_id),
          displayId: num(ret.display_id),
          status: str(ret.status) ?? 'unknown',
          createdAt: str(ret.created_at) ?? '',
          receivedAt: str(ret.received_at),
          refundAmount: num(ret.refund_amount),
        }));
    }
    return { state: 'ok', orders: views, hasMoreOrders: typeof count === 'number' ? count > orders.length : false, returns };
  } catch (error) {
    if (error instanceof MedusaAdminError) {
      // The message names Medusa's status and path without its query, so no customer id reaches the log.
      onError?.(error.message);
      return { state: 'unavailable', message: error.status === undefined || error.status >= 500 ? 'The store did not answer.' : 'The store refused the history request.' };
    }
    throw error;
  }
}
