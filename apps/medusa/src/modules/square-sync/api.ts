// A small Square REST client for the sync (https://developer.squareup.com/reference/square).
// Sandbox only: the starter's Square host accepts only Sandbox grants
// (packages/payload/src/square-host/env.ts), and this client refuses any
// other base URL. The OAuth access token comes from a caller-supplied source;
// tokens stay in Payload's private schema and are never stored here.

export const SQUARE_API_VERSION = "2026-11-18"
export const SQUARE_SANDBOX_BASE = "https://connect.squareupsandbox.com"

export type SquareTokenSource = (merchantId: string) => Promise<string>
export type FetchLike = (url: string, init: { method: string; headers: Record<string, string>; body?: string; redirect: "error"; signal: AbortSignal }) => Promise<{
  ok: boolean
  status: number
  json(): Promise<unknown>
}>

export type CatalogVariation = {
  id: string
  version: number
  is_deleted?: boolean
  item_variation_data?: { item_id?: string; sku?: string; name?: string }
}
export type SquareOrder = {
  id: string
  version?: number
  location_id?: string
  state?: string
  customer_id?: string
  total_money?: { amount: number; currency: string }
}
export type SquareCustomerRecord = { id: string; version?: number; email_address?: string }
export type InventoryAdjustment = {
  catalog_object_id: string
  location_id: string
  quantity: string
  occurred_at: string
  from_state: "IN_STOCK"
  to_state: "SOLD"
}

export class SquareApiError extends Error {
  constructor(readonly status: number, readonly code: string | undefined) {
    // No provider body in the message: it can carry merchant data.
    super(`Square API request failed (${status}${code ? ` ${code}` : ""})`)
  }
}

export interface SquareApi {
  listCatalogVariations(merchantId: string, cursor?: string): Promise<{ objects: CatalogVariation[]; cursor?: string }>
  listCustomers(merchantId: string, cursor?: string): Promise<{ customers: SquareCustomerRecord[]; cursor?: string }>
  searchOrders(merchantId: string, locationIds: string[], cursor?: string): Promise<{ orders: SquareOrder[]; cursor?: string }>
  batchChangeInventory(merchantId: string, idempotencyKey: string, adjustments: InventoryAdjustment[]): Promise<void>
}

export function createSquareApi(options: { baseUrl?: string; getAccessToken: SquareTokenSource; fetch?: FetchLike; timeoutMs?: number }): SquareApi {
  const base = options.baseUrl ?? SQUARE_SANDBOX_BASE
  if (base !== SQUARE_SANDBOX_BASE) throw new Error("The Square sync only talks to the Square Sandbox")
  const doFetch = options.fetch ?? (globalThis.fetch as unknown as FetchLike)
  const timeoutMs = options.timeoutMs ?? 30_000

  async function call<T>(merchantId: string, method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
    const token = await options.getAccessToken(merchantId)
    const response = await doFetch(`${base}${path}`, {
      method,
      headers: {
        authorization: `Bearer ${token}`,
        "square-version": SQUARE_API_VERSION,
        "content-type": "application/json",
        accept: "application/json",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      redirect: "error",
      signal: AbortSignal.timeout(timeoutMs),
    })
    let json: any
    try {
      json = await response.json()
    } catch {
      json = undefined
    }
    if (!response.ok) throw new SquareApiError(response.status, typeof json?.errors?.[0]?.code === "string" ? json.errors[0].code : undefined)
    return json as T
  }
  const q = (cursor?: string) => (cursor ? `&cursor=${encodeURIComponent(cursor)}` : "")

  return {
    async listCatalogVariations(merchantId, cursor) {
      const json = await call<{ objects?: CatalogVariation[]; cursor?: string }>(merchantId, "GET", `/v2/catalog/list?types=ITEM_VARIATION${q(cursor)}`)
      return { objects: json.objects ?? [], cursor: json.cursor }
    },
    async listCustomers(merchantId, cursor) {
      const json = await call<{ customers?: SquareCustomerRecord[]; cursor?: string }>(merchantId, "GET", `/v2/customers?limit=100${q(cursor)}`)
      return { customers: json.customers ?? [], cursor: json.cursor }
    },
    async searchOrders(merchantId, locationIds, cursor) {
      const json = await call<{ orders?: SquareOrder[]; cursor?: string }>(merchantId, "POST", "/v2/orders/search", {
        location_ids: locationIds,
        limit: 100,
        ...(cursor ? { cursor } : {}),
      })
      return { orders: json.orders ?? [], cursor: json.cursor }
    },
    async batchChangeInventory(merchantId, idempotencyKey, adjustments) {
      await call(merchantId, "POST", "/v2/inventory/changes/batch-create", {
        idempotency_key: idempotencyKey,
        changes: adjustments.map((adjustment) => ({ type: "ADJUSTMENT", adjustment })),
        ignore_unchanged_counts: true,
      })
    },
  }
}
