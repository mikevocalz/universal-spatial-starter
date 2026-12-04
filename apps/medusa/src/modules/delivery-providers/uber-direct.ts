// Uber Direct (Deliveries API, "DaaS") client: quote, create, read and cancel
// a courier delivery. Endpoints and fields as documented by Uber:
// - Getting started (token, quotes, deliveries, response fields):
//   https://developer.uber.com/docs/deliveries/get-started
// - Robo Courier test deliveries (test_specifications):
//   https://developer.uber.com/docs/deliveries/guides/robocourier
// - Delivery status webhook (statuses, live_mode):
//   https://developer.uber.com/docs/deliveries/daas/references/api/webhooks/delivery-status-webhook
// - Create/Get/Cancel delivery paths and idempotency_key (kept 6 hours):
//   Uber's Create Delivery reference, as mirrored by the uber_api crate
//   (https://docs.rs/crate/uber_api/0.2.8/source/src/lib.rs).
//
// This build dispatches test deliveries only. Every delivery request carries
// a Robo Courier specification, and any response that says live_mode: true
// is refused (DeliveryProviderError "live_mode_refused"); see ./config.ts.
import { DeliveryProviderError } from "./errors"
import type { DeliveryAddress, DeliveryQuote } from "./quotes"

// Uber returns RFC 3339 timestamps; Date.parse alone would accept "2026" or "1".
const RFC3339 = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/
const TIMEOUT_MS = 10_000
export const UBER_API_BASE_URL = "https://api.uber.com"

export type QuoteRequest = {
  pickup: DeliveryAddress
  dropoff: DeliveryAddress
  pickupPhone?: string
  dropoffPhone?: string
  /** Value of the goods in minor units (US cents for USD). */
  manifestTotalValueMinor?: number
  externalStoreId?: string
}

export type ManifestItem = {
  name: string
  quantity: number
  size: "small" | "medium" | "large" | "xlarge"
  /** Centimetres, as Uber's manifest takes them. */
  dimensions?: { length: number; height: number; depth: number }
}

export type CreateDeliveryRequest = {
  quoteId: string
  /** Stable per dispatch, so a repeated request cannot create a second delivery (Uber keeps it 6 hours). */
  idempotencyKey: string
  pickup: { name: string; address: DeliveryAddress; phone: string }
  dropoff: { name: string; address: DeliveryAddress; phone: string }
  manifestItems: ManifestItem[]
  manifestTotalValueMinor?: number
  externalStoreId?: string
}

/** The fields of an Uber delivery this app keeps. */
export type UberDelivery = {
  id: string
  status: string
  feeMinor: number | undefined
  currency: string | undefined
  trackingUrl: string | undefined
  liveMode: boolean
  courierAssigned: boolean
}

export type UberDirectClientOptions = {
  customerId: string
  getAccessToken: () => Promise<string>
  request?: typeof fetch
  /** Only tests point this elsewhere (./config.ts allows it under NODE_ENV=test on a local database). */
  baseUrl?: string
}

type Json = Record<string, unknown>

function asObject(value: unknown): Json | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Json) : undefined
}

async function call(options: UberDirectClientOptions, method: "GET" | "POST", path: string, body?: Json): Promise<Json> {
  const request = options.request ?? fetch
  const endpoint = new URL(`/v1/customers/${encodeURIComponent(options.customerId)}${path}`, options.baseUrl ?? UBER_API_BASE_URL)
  let response: Response
  try {
    const token = await options.getAccessToken()
    response = await request(endpoint, {
      method,
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
      ...(body ? { body: JSON.stringify(body) } : {}),
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch (error) {
    if (error instanceof DeliveryProviderError) throw error
    // Timeout, reset or DNS failure: the request may have reached Uber.
    throw new DeliveryProviderError("ambiguous", "network", "Uber Direct did not answer")
  }
  let parsed: unknown
  try {
    parsed = await response.json()
  } catch {
    parsed = undefined
  }
  if (!response.ok) {
    const rawCode = asObject(parsed)?.code
    const code = typeof rawCode === "string" && /^[a-z0-9_]{1,64}$/i.test(rawCode) ? rawCode : `http_${response.status}`
    // A 5xx, 408 or 409 says nothing reliable about whether the write happened.
    if (response.status >= 500 || response.status === 408 || response.status === 409) {
      throw new DeliveryProviderError("ambiguous", code, `Uber Direct answered ${response.status}`)
    }
    if (code === "noncancelable_delivery") throw new DeliveryProviderError("not_cancellable", code, "Uber Direct can no longer cancel this delivery")
    throw new DeliveryProviderError("rejected", code, `Uber Direct refused the request (${code})`)
  }
  const object = asObject(parsed)
  if (!object) throw new DeliveryProviderError(method === "POST" ? "ambiguous" : "invalid_response", "unreadable", "Unreadable Uber Direct response")
  return object
}

function readDelivery(raw: Json, write: boolean): UberDelivery {
  const { id, status, fee, currency, tracking_url, live_mode, courier } = raw
  if (typeof id !== "string" || !id || typeof status !== "string" || !status) {
    // After a write, an unreadable body means we do not know what Uber created.
    throw new DeliveryProviderError(write ? "ambiguous" : "invalid_response", "unreadable", "Invalid Uber Direct delivery")
  }
  if (live_mode !== false) {
    throw new DeliveryProviderError("live_mode_refused", "live_mode", "Uber Direct answered for a live delivery; this build dispatches test deliveries only")
  }
  return {
    id,
    status,
    feeMinor: typeof fee === "number" && Number.isSafeInteger(fee) && fee >= 0 ? fee : undefined,
    currency: typeof currency === "string" && /^[a-z]{3}$/i.test(currency) ? currency.toUpperCase() : undefined,
    trackingUrl: typeof tracking_url === "string" && /^https:\/\//.test(tracking_url) ? tracking_url : undefined,
    liveMode: false,
    courierAssigned: asObject(courier) !== undefined,
  }
}

function readQuote(q: Json): DeliveryQuote {
  const { id, fee, currency, expires, duration, live_mode } = q
  if (
    typeof id !== "string" || !id || typeof fee !== "number" || !Number.isSafeInteger(fee) || fee < 0 ||
    typeof currency !== "string" || !/^[a-z]{3}$/i.test(currency) ||
    typeof expires !== "string" || !RFC3339.test(expires) || !Number.isFinite(Date.parse(expires))
  ) {
    throw new DeliveryProviderError("invalid_response", "invalid_quote", "Invalid Uber Direct quote")
  }
  if (live_mode === true) {
    throw new DeliveryProviderError("live_mode_refused", "live_mode", "Uber Direct quoted a live delivery; this build dispatches test deliveries only")
  }
  return {
    provider: "uber-direct",
    id,
    amountMinor: fee,
    currency: currency.toUpperCase(),
    expiresAt: expires,
    ...(typeof duration === "number" && Number.isFinite(duration) && duration >= 0 ? { etaMinutes: duration } : {}),
  }
}

export function createUberDirectClient(options: UberDirectClientOptions) {
  return {
    /** Read-only: a priced offer valid until `expiresAt`. Creates nothing. */
    async quote(input: QuoteRequest): Promise<DeliveryQuote> {
      const body: Json = {
        pickup_address: JSON.stringify(input.pickup),
        dropoff_address: JSON.stringify(input.dropoff),
        ...(input.pickupPhone ? { pickup_phone_number: input.pickupPhone } : {}),
        ...(input.dropoffPhone ? { dropoff_phone_number: input.dropoffPhone } : {}),
        ...(input.manifestTotalValueMinor !== undefined ? { manifest_total_value: input.manifestTotalValueMinor } : {}),
        ...(input.externalStoreId ? { external_store_id: input.externalStoreId } : {}),
      }
      try {
        return readQuote(await call(options, "POST", "/delivery_quotes", body))
      } catch (error) {
        // A quote is read-only: an unanswered quote request created nothing.
        if (error instanceof DeliveryProviderError && error.kind === "ambiguous") {
          throw new DeliveryProviderError("rejected", error.code, "Uber Direct could not quote this delivery right now")
        }
        throw error
      }
    },

    /** Books a courier. Ambiguous outcomes throw kind "ambiguous"; see ./errors.ts. */
    async createDelivery(input: CreateDeliveryRequest): Promise<UberDelivery> {
      const raw = await call(options, "POST", "/deliveries", {
        quote_id: input.quoteId,
        idempotency_key: input.idempotencyKey,
        pickup_name: input.pickup.name,
        pickup_address: JSON.stringify(input.pickup.address),
        pickup_phone_number: input.pickup.phone,
        dropoff_name: input.dropoff.name,
        dropoff_address: JSON.stringify(input.dropoff.address),
        dropoff_phone_number: input.dropoff.phone,
        manifest_items: input.manifestItems,
        ...(input.manifestTotalValueMinor !== undefined ? { manifest_total_value: input.manifestTotalValueMinor } : {}),
        ...(input.externalStoreId ? { external_store_id: input.externalStoreId } : {}),
        // Test deliveries only: a simulated courier, never a real one.
        test_specifications: { robo_courier_specification: { mode: "auto" } },
      })
      return readDelivery(raw, true)
    },

    async getDelivery(deliveryId: string): Promise<UberDelivery> {
      return readDelivery(await call(options, "GET", `/deliveries/${encodeURIComponent(deliveryId)}`), false)
    },

    async cancelDelivery(deliveryId: string): Promise<UberDelivery> {
      return readDelivery(await call(options, "POST", `/deliveries/${encodeURIComponent(deliveryId)}/cancel`, {}), true)
    },
  }
}

export type UberDirectClient = ReturnType<typeof createUberDirectClient>

/**
 * Read-only quote adapter; does not dispatch or charge a courier. Uber reports
 * `fee` as an integer in the currency's minor units and `duration` in minutes.
 */
export function createUberDirectQuoteAdapter(options: UberDirectClientOptions) {
  const client = createUberDirectClient(options)
  return async (input: { pickup: DeliveryAddress; dropoff: DeliveryAddress }): Promise<DeliveryQuote> => {
    try {
      return await client.quote(input)
    } catch (error) {
      if (error instanceof DeliveryProviderError && error.kind === "invalid_response") throw new Error("Invalid Uber Direct quote")
      if (error instanceof DeliveryProviderError) throw new Error("Uber Direct quote failed")
      throw error
    }
  }
}

/**
 * OAuth 2.0 client credentials for the Deliveries API (scope eats.deliveries),
 * cached until a minute before it expires. Concurrent callers share one request.
 */
export function uberAccessTokenSource(input: {
  clientId: string
  clientSecret: string
  tokenUrl?: string
  request?: typeof fetch
  now?: () => number
}): () => Promise<string> {
  const request = input.request ?? fetch
  const now = input.now ?? Date.now
  let cached: { token: string; expiresAt: number } | undefined
  let pending: Promise<string> | undefined
  return async () => {
    if (cached && cached.expiresAt > now()) return cached.token
    pending ??= (async () => {
      try {
        const response = await request(input.tokenUrl ?? "https://auth.uber.com/oauth/v2/token", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            client_id: input.clientId,
            client_secret: input.clientSecret,
            grant_type: "client_credentials",
            scope: "eats.deliveries",
          }).toString(),
          redirect: "error",
          signal: AbortSignal.timeout(TIMEOUT_MS),
        })
        const body = asObject(await response.json().catch(() => undefined))
        const token = body?.access_token
        const expiresIn = body?.expires_in
        if (!response.ok || typeof token !== "string" || !token) {
          throw new DeliveryProviderError("rejected", `token_http_${response.status}`, "Uber Direct refused the client credentials")
        }
        const lifetime = typeof expiresIn === "number" && expiresIn > 120 ? expiresIn : 120
        cached = { token, expiresAt: now() + (lifetime - 60) * 1000 }
        return token
      } finally {
        pending = undefined
      }
    })()
    return pending
  }
}
