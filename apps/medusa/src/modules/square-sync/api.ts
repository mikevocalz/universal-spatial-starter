// A typed Square REST client for the sync and the point of sale
// (https://developer.squareup.com/reference/square). The live client permits
// catalog and location reads. POS and catalog export use the Sandbox client. Every call names the OAuth permissions it needs; the token source
// (src/square-sync.ts) asks Payload's Square host for the merchant's token with
// exactly those scopes, so a missing permission fails before Square is called.
// Tokens stay in Payload's private schema and live here only for one request.

export const SQUARE_API_VERSION = "2026-11-18"
const LIVE_CATALOG_BASE = "https://connect.squareup.com"
export const SQUARE_SANDBOX_BASE = "https://connect.squareupsandbox.com"

/** The merchant's OAuth access token for these scopes, or an error. */
export type SquareTokenSource = (merchantId: string, scopes: readonly string[]) => Promise<string>

export type FetchInit = { method: string; headers: Record<string, string>; body?: string; redirect: "error"; signal: AbortSignal }
export type FetchLike = (url: string, init: FetchInit) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>

export type Money = { amount: number; currency: string }

export type CatalogVariation = {
  id: string
  version: number
  is_deleted?: boolean
  item_variation_data?: { item_id?: string; sku?: string; upc?: string; name?: string; track_inventory?: boolean; pricing_type?: string; price_money?: Money }
}
export type CatalogObject = {
  present_at_all_locations?: boolean
  present_at_location_ids?: string[]
  absent_at_location_ids?: string[]
  type: string
  id: string
  version?: number
  is_deleted?: boolean
  item_data?: {
    description?: string
    image_ids?: string[]
    description_plaintext?: string
    is_archived?: boolean
    name?: string
    categories?: { id: string }[]
    modifier_list_info?: { modifier_list_id: string; enabled?: boolean }[]
    variations?: CatalogVariation[]
  }
  image_data?: { url?: string }
  category_data?: { name?: string }
  modifier_list_data?: { name?: string; modifiers?: { id: string; modifier_data?: { name?: string; price_money?: Money } }[] }
  item_variation_data?: CatalogVariation["item_variation_data"]
}
/** An object for BatchUpsertCatalogObjects: new objects use `#temporary` ids. */
export type CatalogUpsertObject = {
  type: "ITEM" | "ITEM_VARIATION" | "CATEGORY"
  id: string
  version?: number
  present_at_all_locations?: boolean
  item_data?: { name: string; description?: string; categories?: { id: string }[]; variations?: CatalogUpsertObject[] }
  item_variation_data?: { item_id?: string; name: string; sku?: string; pricing_type: "FIXED_PRICING"; price_money: Money; track_inventory?: boolean }
  category_data?: { name: string }
}
export type IdMapping = { client_object_id: string; object_id: string }

export type SquareOrderLine = {
  uid?: string
  name?: string
  quantity: string
  base_price_money?: Money
  catalog_object_id?: string
  total_money?: Money
  note?: string
  metadata?: Record<string, string>
}
export type SquareOrder = {
  id: string
  version?: number
  location_id?: string
  state?: string
  customer_id?: string
  reference_id?: string
  line_items?: SquareOrderLine[]
  total_money?: Money
  total_tax_money?: Money
  total_discount_money?: Money
  total_service_charge_money?: Money
  tenders?: { id: string; payment_id?: string; type?: string }[]
  updated_at?: string
}
export type CreateOrderInput = {
  location_id: string
  reference_id?: string
  customer_id?: string
  line_items: SquareOrderLine[]
  discounts?: { uid: string; name: string; type: "FIXED_AMOUNT"; amount_money: Money; scope: "ORDER" }[]
  service_charges?: { uid: string; name: string; amount_money: Money; calculation_phase: "SUBTOTAL_PHASE"; taxable: false }[]
  metadata?: Record<string, string>
}

export type SquarePaymentRecord = {
  id: string
  status: string
  order_id?: string
  location_id?: string
  amount_money?: Money
  total_money?: Money
  source_type?: string
  reference_id?: string
  receipt_url?: string
  card_details?: { card?: { card_brand?: string; last_4?: string } }
  cash_details?: { buyer_supplied_money?: Money; change_back_money?: Money }
  updated_at?: string
}
export type CreatePaymentInput = {
  idempotency_key: string
  source_id: string
  amount_money: Money
  /** Omitted for a payment without a Square order (the box office). */
  order_id?: string
  location_id: string
  autocomplete: boolean
  reference_id?: string
  verification_token?: string
  buyer_email_address?: string
  customer_id?: string
  note?: string
  cash_details?: { buyer_supplied_money: Money }
}

export type TerminalCheckout = {
  id: string
  status: string
  cancel_reason?: string
  updated_at?: string
  order_id?: string
  location_id?: string
  amount_money?: Money
  payment_ids?: string[]
  device_options?: { device_id?: string }
}
export type SquareRefundRecord = { id: string; status: string; payment_id?: string; order_id?: string; amount_money?: Money; updated_at?: string }
export type SquareCustomerRecord = { id: string; version?: number; email_address?: string }
export type GiftCardRecord = { id: string; state: string; gan?: string; balance_money?: Money }
export type SquareDevice = { id: string; attributes?: { name?: string; type?: string }; status?: { category?: string } }
export type DeviceCodeRecord = { id: string; name?: string; device_id?: string; status?: string; location_id?: string; product_type?: string }
/** A new pairing code. `code` is the secret staff type on the Terminal; it is returned once and never stored. */
export type CreatedDeviceCode = DeviceCodeRecord & { code?: string; pair_by?: string }
/** An Interac (Canada) refund on a Square Terminal (https://developer.squareup.com/reference/square/terminal-api/create-terminal-refund). */
export type TerminalRefundRecord = {
  id: string
  status: string
  payment_id?: string
  /** The Refunds API refund the Terminal created, once it completed. */
  refund_id?: string
  amount_money?: Money
  device_id?: string
  cancel_reason?: string
  updated_at?: string
}
export type CashDrawerShift = {
  id: string
  state?: string
  opened_at?: string
  ended_at?: string
  closed_at?: string
  opened_cash_money?: Money
  expected_cash_money?: Money
  closed_cash_money?: Money
  description?: string
}
export type SquareLocation = { id: string; name?: string; status?: string; currency?: string; country?: string }

export type InventoryAdjustment = {
  catalog_object_id: string
  location_id: string
  quantity: string
  occurred_at: string
  from_state: "IN_STOCK"
  to_state: "SOLD"
}

/** Square answered an error. `code` is Square's first error code; the provider body is never kept. */
export class SquareApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string | undefined,
    readonly category?: string,
    /** A payment Square returned with its error (a decline carries the FAILED payment). */
    readonly payment?: SquarePaymentRecord
  ) {
    super(`Square API request failed (${status}${code ? ` ${code}` : ""})`)
  }
}

/** Payload's Square host refused the token (missing permission, revoked or disconnected grant). */
export class SquareAccessError extends Error {
  constructor(readonly reason: "missing_permission" | "not_connected" | "unavailable") {
    super(`Square access unavailable (${reason})`)
  }
}

// OAuth permissions per call (https://developer.squareup.com/docs/oauth-api/square-permissions).
export const SCOPES = {
  catalogRead: ["ITEMS_READ"],
  catalogWrite: ["ITEMS_READ", "ITEMS_WRITE"],
  inventoryRead: ["INVENTORY_READ"],
  inventoryWrite: ["INVENTORY_WRITE"],
  ordersRead: ["ORDERS_READ"],
  ordersWrite: ["ORDERS_WRITE"],
  paymentsRead: ["PAYMENTS_READ"],
  paymentsWrite: ["PAYMENTS_WRITE"],
  customersRead: ["CUSTOMERS_READ"],
  giftCardsRead: ["GIFTCARDS_READ"],
  devicesRead: ["DEVICES_READ"],
  // Both ListDeviceCodes and CreateDeviceCode require the credential scope;
  // listing associated devices themselves requires DEVICES_READ.
  deviceCodesRead: ["DEVICE_CREDENTIAL_MANAGEMENT"],
  deviceCodesWrite: ["DEVICE_CREDENTIAL_MANAGEMENT"],
  cashDrawerRead: ["CASH_DRAWER_READ"],
  merchantRead: ["MERCHANT_PROFILE_READ"],
} as const

/**
 * The scopes a merchant grant needs for Medusa's Square sync: locations,
 * catalog import and (Medusa-owned catalog) export, inventory both ways,
 * order and customer import, and the read scopes Square requires before it
 * delivers inventory, order, payment, refund, customer and catalog webhooks.
 * The Square host's SQUARE_ALLOWED_SCOPES must include them (.env.example).
 */
export const SQUARE_SYNC_SCOPES = [
  "MERCHANT_PROFILE_READ",
  "ITEMS_READ",
  "ITEMS_WRITE",
  "INVENTORY_READ",
  "INVENTORY_WRITE",
  "ORDERS_READ",
  "PAYMENTS_READ",
  "CUSTOMERS_READ",
] as const

/** What the point of sale adds to SQUARE_SYNC_SCOPES: checkouts, refunds, gift cards, Terminal devices and drawer shifts. */
export const SQUARE_POS_SCOPES = ["ORDERS_WRITE", "PAYMENTS_WRITE", "GIFTCARDS_READ", "DEVICES_READ", "DEVICE_CREDENTIAL_MANAGEMENT", "CASH_DRAWER_READ"] as const

export interface SquareApi {
  listLocations(merchantId: string): Promise<SquareLocation[]>
  listCatalogVariations(merchantId: string, cursor?: string): Promise<{ objects: CatalogVariation[]; cursor?: string }>
  listCatalogObjects(merchantId: string, types: string[], cursor?: string): Promise<{ objects: CatalogObject[]; cursor?: string }>
  batchUpsertCatalog(merchantId: string, idempotencyKey: string, objects: CatalogUpsertObject[]): Promise<{ objects: CatalogObject[]; id_mappings: IdMapping[] }>
  listCustomers(merchantId: string, cursor?: string): Promise<{ customers: SquareCustomerRecord[]; cursor?: string }>
  searchOrders(merchantId: string, locationIds: string[], cursor?: string): Promise<{ orders: SquareOrder[]; cursor?: string }>
  batchChangeInventory(merchantId: string, idempotencyKey: string, adjustments: InventoryAdjustment[]): Promise<void>
  createOrder(merchantId: string, idempotencyKey: string, order: CreateOrderInput): Promise<SquareOrder>
  getOrder(merchantId: string, orderId: string): Promise<SquareOrder>
  payOrder(merchantId: string, orderId: string, idempotencyKey: string, paymentIds: string[], orderVersion?: number): Promise<SquareOrder>
  createPayment(merchantId: string, input: CreatePaymentInput): Promise<SquarePaymentRecord>
  getPayment(merchantId: string, paymentId: string): Promise<SquarePaymentRecord>
  cancelPayment(merchantId: string, paymentId: string): Promise<SquarePaymentRecord>
  createTerminalCheckout(
    merchantId: string,
    idempotencyKey: string,
    input: { order_id: string; location_id: string; amount_money: Money; device_id: string; reference_id?: string; note?: string }
  ): Promise<TerminalCheckout>
  getTerminalCheckout(merchantId: string, checkoutId: string): Promise<TerminalCheckout>
  cancelTerminalCheckout(merchantId: string, checkoutId: string): Promise<TerminalCheckout>
  refundPayment(merchantId: string, input: { idempotency_key: string; payment_id: string; amount_money: Money; reason?: string }): Promise<SquareRefundRecord>
  getRefund(merchantId: string, refundId: string): Promise<SquareRefundRecord>
  getGiftCardByGan(merchantId: string, gan: string): Promise<GiftCardRecord>
  listDevices(merchantId: string, locationId: string): Promise<SquareDevice[]>
  listDeviceCodes(merchantId: string, locationId: string): Promise<DeviceCodeRecord[]>
  createDeviceCode(merchantId: string, idempotencyKey: string, input: { name: string; location_id: string }): Promise<CreatedDeviceCode>
  createTerminalRefund(
    merchantId: string,
    idempotencyKey: string,
    input: { payment_id: string; amount_money: Money; device_id: string; reason: string }
  ): Promise<TerminalRefundRecord>
  getTerminalRefund(merchantId: string, terminalRefundId: string): Promise<TerminalRefundRecord>
  cancelTerminalRefund(merchantId: string, terminalRefundId: string): Promise<TerminalRefundRecord>
  listCashDrawerShifts(merchantId: string, locationId: string, beginTime?: string, endTime?: string, cursor?: string): Promise<{ shifts: CashDrawerShift[]; cursor?: string }>
}

type Json = Record<string, unknown>
const isRecord = (value: unknown): value is Json => typeof value === "object" && value !== null && !Array.isArray(value)
function firstError(json: unknown): { code?: string; category?: string } {
  if (!isRecord(json) || !Array.isArray(json.errors) || !isRecord(json.errors[0])) return {}
  const e = json.errors[0]
  return { code: typeof e.code === "string" ? e.code : undefined, category: typeof e.category === "string" ? e.category : undefined }
}
/** Reads `key` from a Square response, whose shape is Square's documented contract (typed above). */
function field<T>(json: unknown, key: string): T | undefined {
  return isRecord(json) ? (json[key] as T | undefined) : undefined
}

export function createSquareApi(options: { liveCatalog?: boolean; baseUrl?: string; getAccessToken: SquareTokenSource; fetch?: FetchLike; timeoutMs?: number }): SquareApi {
  const base = options.liveCatalog ? LIVE_CATALOG_BASE : options.baseUrl ?? SQUARE_SANDBOX_BASE
  if (!options.liveCatalog && base !== SQUARE_SANDBOX_BASE) throw new Error("The Square sync only talks to the Square Sandbox")
  const doFetch: FetchLike =
    options.fetch ??
    (async (url, init) => {
      const response = await fetch(url, init)
      return { ok: response.ok, status: response.status, json: () => response.json() }
    })
  const timeoutMs = options.timeoutMs ?? 30_000

  async function call(merchantId: string, scopes: readonly string[], method: "GET" | "POST" | "PUT", path: string, body?: unknown): Promise<unknown> {
    if (options.liveCatalog && (method !== "GET" || (path !== "/v2/locations" && !path.startsWith("/v2/catalog/list?types=")))) {
      throw new SquareAccessError("missing_permission")
    }
    const token = await options.getAccessToken(merchantId, scopes)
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
    let json: unknown
    try {
      json = await response.json()
    } catch {
      json = undefined
    }
    if (!response.ok) {
      const { code, category } = firstError(json)
      throw new SquareApiError(response.status, code, category, field<SquarePaymentRecord>(json, "payment"))
    }
    return json
  }
  const q = (cursor?: string) => (cursor ? `&cursor=${encodeURIComponent(cursor)}` : "")
  const seg = (id: string) => encodeURIComponent(id)
  const must = <T>(value: T | undefined, what: string): T => {
    if (value === undefined) throw new SquareApiError(502, `MISSING_${what.toUpperCase()}`)
    return value
  }

  return {
    async listLocations(merchantId) {
      return field<SquareLocation[]>(await call(merchantId, SCOPES.merchantRead, "GET", "/v2/locations"), "locations") ?? []
    },
    async listCatalogVariations(merchantId, cursor) {
      const json = await call(merchantId, SCOPES.catalogRead, "GET", `/v2/catalog/list?types=ITEM_VARIATION${q(cursor)}`)
      return { objects: field<CatalogVariation[]>(json, "objects") ?? [], cursor: field<string>(json, "cursor") }
    },
    async listCatalogObjects(merchantId, types, cursor) {
      const json = await call(merchantId, SCOPES.catalogRead, "GET", `/v2/catalog/list?types=${types.map(encodeURIComponent).join(",")}${q(cursor)}`)
      return { objects: field<CatalogObject[]>(json, "objects") ?? [], cursor: field<string>(json, "cursor") }
    },
    async batchUpsertCatalog(merchantId, idempotencyKey, objects) {
      const json = await call(merchantId, SCOPES.catalogWrite, "POST", "/v2/catalog/batch-upsert", { idempotency_key: idempotencyKey, batches: [{ objects }] })
      return { objects: field<CatalogObject[]>(json, "objects") ?? [], id_mappings: field<IdMapping[]>(json, "id_mappings") ?? [] }
    },
    async listCustomers(merchantId, cursor) {
      const json = await call(merchantId, SCOPES.customersRead, "GET", `/v2/customers?limit=100${q(cursor)}`)
      return { customers: field<SquareCustomerRecord[]>(json, "customers") ?? [], cursor: field<string>(json, "cursor") }
    },
    async searchOrders(merchantId, locationIds, cursor) {
      const json = await call(merchantId, SCOPES.ordersRead, "POST", "/v2/orders/search", { location_ids: locationIds, limit: 100, ...(cursor ? { cursor } : {}) })
      return { orders: field<SquareOrder[]>(json, "orders") ?? [], cursor: field<string>(json, "cursor") }
    },
    async batchChangeInventory(merchantId, idempotencyKey, adjustments) {
      await call(merchantId, SCOPES.inventoryWrite, "POST", "/v2/inventory/changes/batch-create", {
        idempotency_key: idempotencyKey,
        // Square retired `adjustment.location_id` at API version 2026-07-15
        // (the Sandbox answers API_VERSION_INCOMPATIBLE); an adjustment at one
        // location names it as both its from and to location.
        changes: adjustments.map(({ location_id, ...adjustment }) => ({
          type: "ADJUSTMENT",
          adjustment: { ...adjustment, from_location_id: location_id, to_location_id: location_id },
        })),
        ignore_unchanged_counts: true,
      })
    },
    async createOrder(merchantId, idempotencyKey, order) {
      return must(field<SquareOrder>(await call(merchantId, SCOPES.ordersWrite, "POST", "/v2/orders", { idempotency_key: idempotencyKey, order }), "order"), "order")
    },
    async getOrder(merchantId, orderId) {
      return must(field<SquareOrder>(await call(merchantId, SCOPES.ordersRead, "GET", `/v2/orders/${seg(orderId)}`), "order"), "order")
    },
    async payOrder(merchantId, orderId, idempotencyKey, paymentIds, orderVersion) {
      const body = { idempotency_key: idempotencyKey, payment_ids: paymentIds, ...(orderVersion === undefined ? {} : { order_version: orderVersion }) }
      return must(field<SquareOrder>(await call(merchantId, [...SCOPES.ordersWrite, ...SCOPES.paymentsWrite], "POST", `/v2/orders/${seg(orderId)}/pay`, body), "order"), "order")
    },
    async createPayment(merchantId, input) {
      return must(field<SquarePaymentRecord>(await call(merchantId, SCOPES.paymentsWrite, "POST", "/v2/payments", input), "payment"), "payment")
    },
    async getPayment(merchantId, paymentId) {
      return must(field<SquarePaymentRecord>(await call(merchantId, SCOPES.paymentsRead, "GET", `/v2/payments/${seg(paymentId)}`), "payment"), "payment")
    },
    async cancelPayment(merchantId, paymentId) {
      return must(field<SquarePaymentRecord>(await call(merchantId, SCOPES.paymentsWrite, "POST", `/v2/payments/${seg(paymentId)}/cancel`, {}), "payment"), "payment")
    },
    async createTerminalCheckout(merchantId, idempotencyKey, input) {
      const checkout = {
        amount_money: input.amount_money,
        order_id: input.order_id,
        location_id: input.location_id,
        reference_id: input.reference_id,
        note: input.note,
        device_options: { device_id: input.device_id },
      }
      const json = await call(merchantId, SCOPES.paymentsWrite, "POST", "/v2/terminals/checkouts", { idempotency_key: idempotencyKey, checkout })
      return must(field<TerminalCheckout>(json, "checkout"), "checkout")
    },
    async getTerminalCheckout(merchantId, checkoutId) {
      return must(field<TerminalCheckout>(await call(merchantId, SCOPES.paymentsRead, "GET", `/v2/terminals/checkouts/${seg(checkoutId)}`), "checkout"), "checkout")
    },
    async cancelTerminalCheckout(merchantId, checkoutId) {
      return must(field<TerminalCheckout>(await call(merchantId, SCOPES.paymentsWrite, "POST", `/v2/terminals/checkouts/${seg(checkoutId)}/cancel`, {}), "checkout"), "checkout")
    },
    async refundPayment(merchantId, input) {
      return must(field<SquareRefundRecord>(await call(merchantId, SCOPES.paymentsWrite, "POST", "/v2/refunds", input), "refund"), "refund")
    },
    async getRefund(merchantId, refundId) {
      return must(field<SquareRefundRecord>(await call(merchantId, SCOPES.paymentsRead, "GET", `/v2/refunds/${seg(refundId)}`), "refund"), "refund")
    },
    async getGiftCardByGan(merchantId, gan) {
      return must(field<GiftCardRecord>(await call(merchantId, SCOPES.giftCardsRead, "POST", "/v2/gift-cards/from-gan", { gan }), "gift_card"), "gift_card")
    },
    async listDevices(merchantId, locationId) {
      return field<SquareDevice[]>(await call(merchantId, SCOPES.devicesRead, "GET", `/v2/devices?location_id=${seg(locationId)}`), "devices") ?? []
    },
    async listDeviceCodes(merchantId, locationId) {
      return field<DeviceCodeRecord[]>(await call(merchantId, SCOPES.deviceCodesRead, "GET", `/v2/devices/codes?location_id=${seg(locationId)}&product_type=TERMINAL_API`), "device_codes") ?? []
    },
    async createDeviceCode(merchantId, idempotencyKey, input) {
      const body = { idempotency_key: idempotencyKey, device_code: { name: input.name, location_id: input.location_id, product_type: "TERMINAL_API" } }
      return must(field<CreatedDeviceCode>(await call(merchantId, SCOPES.deviceCodesWrite, "POST", "/v2/devices/codes", body), "device_code"), "device_code")
    },
    async createTerminalRefund(merchantId, idempotencyKey, input) {
      const json = await call(merchantId, SCOPES.paymentsWrite, "POST", "/v2/terminals/refunds", { idempotency_key: idempotencyKey, refund: input })
      return must(field<TerminalRefundRecord>(json, "refund"), "refund")
    },
    async getTerminalRefund(merchantId, terminalRefundId) {
      return must(field<TerminalRefundRecord>(await call(merchantId, SCOPES.paymentsRead, "GET", `/v2/terminals/refunds/${seg(terminalRefundId)}`), "refund"), "refund")
    },
    async cancelTerminalRefund(merchantId, terminalRefundId) {
      return must(field<TerminalRefundRecord>(await call(merchantId, SCOPES.paymentsWrite, "POST", `/v2/terminals/refunds/${seg(terminalRefundId)}/cancel`, {}), "refund"), "refund")
    },
    async listCashDrawerShifts(merchantId, locationId, beginTime, endTime, cursor) {
      const params = new URLSearchParams({ location_id: locationId, limit: "50" })
      if (beginTime) params.set("begin_time", beginTime)
      if (endTime) params.set("end_time", endTime)
      if (cursor) params.set("cursor", cursor)
      const json = await call(merchantId, SCOPES.cashDrawerRead, "GET", `/v2/cash-drawers/shifts?${params}`)
      return { shifts: field<CashDrawerShift[]>(json, "cash_drawer_shifts") ?? field<CashDrawerShift[]>(json, "items") ?? [], cursor: field<string>(json, "cursor") }
    },
  }
}
