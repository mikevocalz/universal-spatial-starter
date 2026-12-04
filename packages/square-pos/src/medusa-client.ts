import {
  SQUARE_POS_BASE_PATH,
  type SquarePosCapabilitiesResponse,
  type SquarePosCheckout,
} from '@acme/commerce/square-pos';

import { reasonMessage } from './reasons.ts';
import type { MobileCredential, PosClient } from './types.ts';

// PosClient over Medusa's Square POS routes (@acme/commerce/square-pos). The
// staff session goes in `headers` (a session cookie or the bearer token from
// POST /auth/user/emailpass). Responses are checked for the fields this code
// branches on; a response without them is an error, never a guessed default.

export type FetchLike = (url: string, init: { method: string; headers: Record<string, string>; body?: string }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

export class PosClientError extends Error {
  readonly status: number;
  readonly reason: string;
  constructor(status: number, reason: string) {
    super(`Square POS request failed (${status} ${reason})`);
    this.status = status;
    this.reason = reason;
  }
}

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);

const CHECKOUT_STATUSES = new Set(['awaiting_payment', 'paid', 'completed', 'failed', 'canceled', 'partially_refunded', 'refunded']);

function isCheckout(value: unknown): value is SquarePosCheckout {
  return (
    isObject(value) &&
    typeof value.id === 'string' &&
    typeof value.status === 'string' &&
    CHECKOUT_STATUSES.has(value.status) &&
    Array.isArray(value.payments) &&
    isObject(value.total) &&
    typeof value.total.amount === 'number'
  );
}

export function parseCheckout(body: unknown): SquarePosCheckout {
  const checkout = isObject(body) ? body.checkout : undefined;
  if (!isCheckout(checkout)) throw new PosClientError(502, 'unexpected_response');
  return checkout;
}

function isCapabilities(value: unknown): value is SquarePosCapabilitiesResponse {
  return isObject(value) && value.environment === 'sandbox' && typeof value.square_location_id === 'string' && Array.isArray(value.capabilities);
}

export function parseCapabilities(body: unknown): SquarePosCapabilitiesResponse {
  if (!isCapabilities(body)) throw new PosClientError(502, 'unexpected_response');
  return body;
}

type Headers = Record<string, string>;

export function createMedusaPosClient(options: { baseUrl: string; headers: Headers | (() => Headers | Promise<Headers>); fetch?: FetchLike }): PosClient {
  const base = `${options.baseUrl.replace(/\/+$/, '')}${SQUARE_POS_BASE_PATH}`;
  const doFetch: FetchLike = options.fetch ?? ((url, init) => fetch(url, init));

  async function call(method: 'GET' | 'POST', path: string, body?: unknown): Promise<unknown> {
    const session = typeof options.headers === 'function' ? await options.headers() : options.headers;
    const headers = { ...session, accept: 'application/json', ...(body === undefined ? {} : { 'content-type': 'application/json' }) };
    let response: Awaited<ReturnType<FetchLike>>;
    try {
      response = await doFetch(`${base}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    } catch {
      throw new PosClientError(0, 'request_failed');
    }
    let json: unknown = null;
    try {
      json = await response.json();
    } catch {
      json = null;
    }
    if (!response.ok) {
      // The contract's error body: { type, code?, message }. `code` first, Medusa's `type` second.
      const code = isObject(json) && typeof json.code === 'string' ? json.code : isObject(json) && typeof json.type === 'string' ? json.type : 'request_failed';
      throw new PosClientError(response.status, code);
    }
    return json;
  }

  const seg = encodeURIComponent;

  return {
    async capabilities(squareLocationId) {
      return parseCapabilities(await call('GET', `/capabilities?square_location_id=${seg(squareLocationId)}`));
    },
    async createCheckout(request) {
      return parseCheckout(await call('POST', '/checkouts', request));
    },
    async verifyCheckout(id, paymentId) {
      return parseCheckout(await call('POST', `/checkouts/${seg(id)}/verify`, paymentId ? { payment_id: paymentId } : {}));
    },
    async cancelCheckout(id) {
      return parseCheckout(await call('POST', `/checkouts/${seg(id)}/cancel`, {}));
    },
    async issueMobileCredential(): Promise<MobileCredential> {
      // No route issues one: Square's Mobile Payments SDK signs in with the merchant's
      // OAuth access token, and the server keeps merchant tokens off devices.
      return { status: 'unsupported', reason: 'device_credential_not_issued', message: reasonMessage('device_credential_not_issued') };
    },
  };
}
