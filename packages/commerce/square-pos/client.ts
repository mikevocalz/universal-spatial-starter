// A typed client for the /admin/square-pos routes (contract.ts). Web and
// native share it; each passes its own way of authenticating: the Medusa
// admin dashboard sends its session cookie, a native staff device sends the
// staff member's bearer token. The client only sends choices (a location, a
// cart, a tender, the cash handed over); every amount comes back from Medusa.
import {
  SQUARE_POS_BASE_PATH,
  type SquarePosCapabilitiesResponse,
  type SquarePosCartCreateRequest,
  type SquarePosCartCustomerRequest,
  type SquarePosCartResponse,
  type SquarePosCashDrawerShiftListResponse,
  type SquarePosCashMovementListResponse,
  type SquarePosCashMovementRequest,
  type SquarePosCashMovementResponse,
  type SquarePosCatalogQuery,
  type SquarePosCatalogResponse,
  type SquarePosCheckoutCreateRequest,
  type SquarePosCheckoutListResponse,
  type SquarePosCheckoutResponse,
  type SquarePosCheckoutStatus,
  type SquarePosDeviceListResponse,
  type SquarePosErrorCode,
  type SquarePosGiftCardLookupRequest,
  type SquarePosGiftCardLookupResponse,
  type SquarePosRefundRequest,
  type SquarePosRefundResponse,
  type SquarePosRegisterCloseRequest,
  type SquarePosRegisterCurrentResponse,
  type SquarePosRegisterOpenRequest,
  type SquarePosRegisterSessionListResponse,
  type SquarePosRegisterSessionResponse,
  type SquarePosStaffListResponse,
  type SquarePosStaffResponse,
  type SquarePosStaffUpdateRequest,
  type SquarePosVerifyRequest,
} from './contract.ts';

const ERROR_CODES: ReadonlySet<string> = new Set<SquarePosErrorCode>([
  'invalid_input', 'not_found', 'not_connected', 'missing_permission', 'square_unavailable', 'catalog_search_unavailable', 'payment_declined',
  'conflict', 'amount_mismatch', 'out_of_stock', 'unsupported', 'forbidden', 'register_closed',
]);

/** Codes the client adds for answers that never reached a route. */
export type SquarePosClientErrorCode = SquarePosErrorCode | 'network' | 'unauthorized' | 'unknown';

/** A failed call. `code` picks the message the screen shows; `status` is 0 when no answer arrived. */
export class SquarePosRequestError extends Error {
  readonly code: SquarePosClientErrorCode;
  readonly status: number;
  constructor(code: SquarePosClientErrorCode, status: number, message: string) {
    super(message);
    this.name = 'SquarePosRequestError';
    this.code = code;
    this.status = status;
  }
}

export interface SquarePosClientOptions {
  /** Medusa's origin, or '' for the same origin (the Medusa admin dashboard). */
  readonly baseUrl: string;
  /** 'include' sends the dashboard's session cookie; native staff devices use 'omit' and a bearer token. */
  readonly credentials: 'include' | 'omit';
  /** Extra headers per request, e.g. `{ authorization: 'Bearer …' }`. Called on every request. */
  readonly headers?: () => Promise<Record<string, string>> | Record<string, string>;
  readonly fetch?: typeof fetch;
}

type Query = Readonly<Record<string, string | number | undefined>>;

function search(query: Query | undefined): string {
  if (!query) return '';
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (value !== undefined && value !== '') params.set(key, String(value));
  const text = params.toString();
  return text ? `?${text}` : '';
}

/** Medusa's own error types, for refusals that carry no POS `code`. */
const MEDUSA_TYPES: Readonly<Record<string, SquarePosClientErrorCode>> = {
  invalid_data: 'invalid_input',
  not_found: 'not_found',
  not_allowed: 'forbidden',
  unauthorized: 'unauthorized',
  conflict: 'conflict',
  payment_authorization_error: 'payment_declined',
};

function readError(status: number, body: unknown): SquarePosRequestError {
  const record = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : {};
  const message = typeof record.message === 'string' && record.message ? record.message : `Medusa answered ${status}.`;
  // Medusa's error body is `{ type, message }` with an optional `code`; the
  // POS routes put their own code in `code` (or, before that change, `type`).
  for (const key of ['code', 'type'] as const) {
    const value = record[key];
    if (typeof value === 'string' && ERROR_CODES.has(value)) return new SquarePosRequestError(value as SquarePosErrorCode, status, message);
  }
  const medusaType = typeof record.type === 'string' ? MEDUSA_TYPES[record.type] : undefined;
  if (medusaType) return new SquarePosRequestError(medusaType, status, message);
  if (status === 401) return new SquarePosRequestError('unauthorized', status, message);
  if (status === 403) return new SquarePosRequestError('forbidden', status, message);
  if (status === 404) return new SquarePosRequestError('not_found', status, message);
  return new SquarePosRequestError('unknown', status, message);
}

export function createSquarePosClient(options: SquarePosClientOptions) {
  const base = options.baseUrl.replace(/\/+$/, '') + SQUARE_POS_BASE_PATH;
  const run = options.fetch ?? fetch;

  async function request<T>(path: string, init: { method?: 'GET' | 'POST' | 'PUT' | 'DELETE'; body?: unknown; query?: Query } = {}): Promise<T> {
    const headers: Record<string, string> = { accept: 'application/json', ...(await options.headers?.()) };
    if (init.body !== undefined) headers['content-type'] = 'application/json';
    let response: Response;
    try {
      response = await run(base + path + search(init.query), {
        method: init.method ?? 'GET',
        credentials: options.credentials,
        headers,
        ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
      });
    } catch (cause) {
      throw new SquarePosRequestError('network', 0, cause instanceof Error ? cause.message : 'The request did not reach Medusa.');
    }
    const text = await response.text();
    let body: unknown = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = null;
    }
    if (!response.ok) throw readError(response.status, body);
    return body as T;
  }

  const id = encodeURIComponent;
  const post = <T>(path: string, body: unknown) => request<T>(path, { method: 'POST', body });
  return {
    me: (squareLocationId: string) => request<SquarePosStaffResponse>('/me', { query: { square_location_id: squareLocationId } }),
    capabilities: (squareLocationId: string) =>
      request<SquarePosCapabilitiesResponse>('/capabilities', { query: { square_location_id: squareLocationId } }),
    catalog: (query: SquarePosCatalogQuery) => request<SquarePosCatalogResponse>('/catalog', { query: { ...query } }),
    devices: (squareLocationId: string) => request<SquarePosDeviceListResponse>('/devices', { query: { square_location_id: squareLocationId } }),

    createCart: (body: SquarePosCartCreateRequest) => post<SquarePosCartResponse>('/carts', body),
    cart: (cartId: string) => request<SquarePosCartResponse>(`/carts/${id(cartId)}`),
    addLine: (cartId: string, variantId: string, quantity: number) =>
      post<SquarePosCartResponse>(`/carts/${id(cartId)}/lines`, { variant_id: variantId, quantity }),
    setLineQuantity: (cartId: string, lineId: string, quantity: number) =>
      post<SquarePosCartResponse>(`/carts/${id(cartId)}/lines/${id(lineId)}`, { quantity }),
    applyPromotion: (cartId: string, code: string) => post<SquarePosCartResponse>(`/carts/${id(cartId)}/promotions`, { code }),
    removePromotion: (cartId: string, code: string) =>
      request<SquarePosCartResponse>(`/carts/${id(cartId)}/promotions/${id(code)}`, { method: 'DELETE' }),
    setCustomer: (cartId: string, body: SquarePosCartCustomerRequest) => post<SquarePosCartResponse>(`/carts/${id(cartId)}/customer`, body),

    createCheckout: (body: SquarePosCheckoutCreateRequest) => post<SquarePosCheckoutResponse>('/checkouts', body),
    checkouts: (query: { square_location_id: string; status?: SquarePosCheckoutStatus; limit?: number; offset?: number }) =>
      request<SquarePosCheckoutListResponse>('/checkouts', { query }),
    checkout: (checkoutId: string) => request<SquarePosCheckoutResponse>(`/checkouts/${id(checkoutId)}`),
    verify: (checkoutId: string, body: SquarePosVerifyRequest = {}) => post<SquarePosCheckoutResponse>(`/checkouts/${id(checkoutId)}/verify`, body),
    cancel: (checkoutId: string) => post<SquarePosCheckoutResponse>(`/checkouts/${id(checkoutId)}/cancel`, {}),
    refund: (checkoutId: string, body: SquarePosRefundRequest) => post<SquarePosRefundResponse>(`/checkouts/${id(checkoutId)}/refunds`, body),
    lookupGiftCard: (body: SquarePosGiftCardLookupRequest) => post<SquarePosGiftCardLookupResponse>('/gift-cards/lookup', body),

    openRegister: (registerId: string, body: SquarePosRegisterOpenRequest) =>
      post<SquarePosRegisterSessionResponse>(`/registers/${id(registerId)}/open`, body),
    currentSession: (registerId: string, squareLocationId: string) =>
      request<SquarePosRegisterCurrentResponse>(`/registers/${id(registerId)}/current`, { query: { square_location_id: squareLocationId } }),
    moveCash: (sessionId: string, body: SquarePosCashMovementRequest) =>
      post<SquarePosCashMovementResponse>(`/register-sessions/${id(sessionId)}/cash-movements`, body),
    closeRegister: (sessionId: string, body: SquarePosRegisterCloseRequest) =>
      post<SquarePosRegisterSessionResponse>(`/register-sessions/${id(sessionId)}/close`, body),
    sessions: (query: { square_location_id: string; register_id?: string; status?: 'open' | 'closed'; limit?: number; offset?: number }) =>
      request<SquarePosRegisterSessionListResponse>('/register-sessions', { query }),
    movements: (sessionId: string) => request<SquarePosCashMovementListResponse>(`/register-sessions/${id(sessionId)}/movements`),
    drawerShifts: (query: { square_location_id: string; begin_time?: string; end_time?: string }) =>
      request<SquarePosCashDrawerShiftListResponse>('/cash-drawer-shifts', { query }),

    staff: (squareLocationId: string) => request<SquarePosStaffListResponse>('/staff', { query: { square_location_id: squareLocationId } }),
    /** The contract names no answer body for this route; callers read `staff()` again afterwards. */
    setStaffRole: async (userId: string, body: SquarePosStaffUpdateRequest): Promise<void> => {
      await request<unknown>(`/staff/${id(userId)}`, { method: 'PUT', body });
    },
  };
}

export type SquarePosClient = ReturnType<typeof createSquarePosClient>;
