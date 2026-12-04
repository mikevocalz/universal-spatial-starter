// A recorded Square double for the integration suites: it keeps orders,
// payments, refunds and Terminal checkouts in memory and follows the Square
// rules the point of sale depends on. Each write with an idempotency key Square
// has seen answers the first result again (https://developer.squareup.com/docs/build-basics/common-api-patterns/idempotency),
// a delayed-capture payment is APPROVED until PayOrder, PayOrder completes the
// order only when the approved payments add up to its total, and a declined
// source answers 402 with the FAILED payment, as the Sandbox does for
// `cnon:card-nonce-declined`. It does not prove anything about the real
// Square Sandbox; integration-tests/http/square-sandbox.spec.ts does that.
import {
  SquareApiError,
  type CatalogObject,
  type CatalogUpsertObject,
  type CatalogVariation,
  type CreateOrderInput,
  type CreatePaymentInput,
  type InventoryAdjustment,
  type SquareApi,
  type SquareCustomerRecord,
  type SquareOrder,
  type SquarePaymentRecord,
  type SquareRefundRecord,
  type TerminalCheckout,
  type TerminalRefundRecord,
} from "../src/modules/square-sync/api"

export class FakeSquare implements SquareApi {
  variations: CatalogVariation[] = []
  catalogObjects: CatalogObject[] = []
  customers: SquareCustomerRecord[] = []
  orders: SquareOrder[] = []
  writes: { merchantId: string; key: string; adjustments: InventoryAdjustment[] }[] = []
  upserts: { key: string; objects: CatalogUpsertObject[] }[] = []
  failNextWrite = false
  /** Called inside batchChangeInventory before it records the write (a crash test kills the caller's connection here). */
  beforeWrite?: () => Promise<void>
  calls: string[] = []
  posOrders = new Map<string, SquareOrder>()
  payments = new Map<string, SquarePaymentRecord>()
  refunds = new Map<string, SquareRefundRecord>()
  terminal = new Map<string, TerminalCheckout>()
  terminalRefunds = new Map<string, TerminalRefundRecord>()
  private keys = new Map<string, unknown>()
  private seq = 0
  private id = (prefix: string) => `${prefix}${++this.seq}`
  private once<T>(key: string, make: () => T): T {
    if (this.keys.has(key)) return this.keys.get(key) as T
    const value = make()
    this.keys.set(key, value)
    return value
  }

  async listLocations() {
    return [{ id: "LSTORE", name: "Store", status: "ACTIVE", currency: "USD", country: "US" }]
  }
  async listCatalogVariations(_merchantId: string, cursor?: string) {
    // Two pages, to exercise the cursor.
    const half = Math.ceil(this.variations.length / 2)
    return cursor ? { objects: this.variations.slice(half) } : { objects: this.variations.slice(0, half), cursor: "page-2" }
  }
  async listCatalogObjects(_merchantId: string, types: string[]) {
    return { objects: this.catalogObjects.filter((o) => types.includes(o.type)) }
  }
  async batchUpsertCatalog(_merchantId: string, key: string, objects: CatalogUpsertObject[]) {
    return this.once(`catalog:${key}`, () => {
      this.upserts.push({ key, objects })
      const mappings: { client_object_id: string; object_id: string }[] = []
      const real = (id: string) => {
        if (!id.startsWith("#")) return id
        const object_id = this.id("SQOBJ")
        mappings.push({ client_object_id: id, object_id })
        return object_id
      }
      const out: CatalogObject[] = objects.map((o) => {
        const id = real(o.id)
        return {
          type: o.type,
          id,
          version: (o.version ?? 0) + 1,
          ...(o.item_data
            ? { item_data: { name: o.item_data.name, variations: (o.item_data.variations ?? []).map((v) => ({ id: real(v.id), version: (v.version ?? 0) + 1 })) } }
            : {}),
        }
      })
      return { objects: out, id_mappings: mappings }
    })
  }
  async listCustomers() {
    return { customers: this.customers }
  }
  async searchOrders(_merchantId: string, locationIds: string[]) {
    return { orders: this.orders.filter((o) => o.location_id && locationIds.includes(o.location_id)) }
  }
  async batchChangeInventory(merchantId: string, key: string, adjustments: InventoryAdjustment[]) {
    await this.beforeWrite?.()
    this.writes.push({ merchantId, key, adjustments })
    if (this.failNextWrite) {
      this.failNextWrite = false
      throw new SquareApiError(500, "INTERNAL_SERVER_ERROR")
    }
  }

  async createOrder(_merchantId: string, key: string, input: CreateOrderInput) {
    return this.once(`order:${key}`, () => {
      this.calls.push("createOrder")
      const currency = input.line_items[0]?.base_price_money?.currency ?? "USD"
      const lines = input.line_items.reduce((sum, l) => sum + Number(l.quantity) * (l.base_price_money?.amount ?? 0), 0)
      const discount = (input.discounts ?? []).reduce((sum, d) => sum + d.amount_money.amount, 0)
      const charges = (input.service_charges ?? []).reduce((sum, c) => sum + c.amount_money.amount, 0)
      const order: SquareOrder = {
        id: this.id("ORD"),
        version: 1,
        location_id: input.location_id,
        state: "OPEN",
        reference_id: input.reference_id,
        line_items: input.line_items,
        total_money: { amount: lines - discount + charges, currency },
        total_discount_money: { amount: discount, currency },
        total_service_charge_money: { amount: charges, currency },
        total_tax_money: { amount: 0, currency },
        tenders: [],
      }
      this.posOrders.set(order.id, order)
      return order
    })
  }
  async getOrder(_merchantId: string, orderId: string) {
    const order = this.posOrders.get(orderId)
    if (!order) throw new SquareApiError(404, "NOT_FOUND")
    return order
  }
  async payOrder(_merchantId: string, orderId: string, key: string, paymentIds: string[]) {
    return this.once(`pay:${key}`, () => {
      this.calls.push("payOrder")
      const order = this.posOrders.get(orderId)
      if (!order) throw new SquareApiError(404, "NOT_FOUND")
      const payments = paymentIds.map((id) => this.payments.get(id))
      const sum = payments.reduce((s, p) => s + (p?.amount_money?.amount ?? 0), 0)
      if (payments.some((p) => p?.status !== "APPROVED") || sum !== order.total_money?.amount) throw new SquareApiError(400, "BAD_REQUEST")
      for (const p of payments) p!.status = "COMPLETED"
      order.state = "COMPLETED"
      order.version = (order.version ?? 1) + 1
      order.tenders = paymentIds.map((payment_id) => ({ id: `T-${payment_id}`, payment_id }))
      return order
    })
  }
  /** Sources that decline, as in the Sandbox's test values. */
  declined = new Set(["cnon:card-nonce-declined"])
  async createPayment(_merchantId: string, input: CreatePaymentInput) {
    return this.once(`payment:${input.idempotency_key}`, () => {
      this.calls.push(`createPayment:${input.source_id}`)
      const payment: SquarePaymentRecord = {
        id: this.id("PAY"),
        status: this.declined.has(input.source_id) ? "FAILED" : input.autocomplete ? "COMPLETED" : "APPROVED",
        order_id: input.order_id,
        location_id: input.location_id,
        amount_money: input.amount_money,
        reference_id: input.reference_id,
        source_type: input.source_id === "CASH" ? "CASH" : "CARD",
        receipt_url: "https://squareupsandbox.com/receipt/preview/fake",
        ...(input.source_id === "CASH"
          ? { cash_details: { buyer_supplied_money: input.cash_details!.buyer_supplied_money, change_back_money: { amount: input.cash_details!.buyer_supplied_money.amount - input.amount_money.amount, currency: input.amount_money.currency } } }
          : { card_details: { card: { card_brand: "VISA", last_4: "1111" } } }),
      }
      this.payments.set(payment.id, payment)
      if (payment.status === "FAILED") throw new SquareApiError(400, "GENERIC_DECLINE", "PAYMENT_METHOD_ERROR", payment)
      return payment
    })
  }
  async getPayment(_merchantId: string, paymentId: string) {
    const p = this.payments.get(paymentId)
    if (!p) throw new SquareApiError(404, "NOT_FOUND")
    return p
  }
  async cancelPayment(_merchantId: string, paymentId: string) {
    const p = this.payments.get(paymentId)
    if (!p) throw new SquareApiError(404, "NOT_FOUND")
    this.calls.push(`cancelPayment:${paymentId}`)
    if (p.status === "APPROVED") p.status = "CANCELED"
    return p
  }
  async createTerminalCheckout(_merchantId: string, key: string, input: { order_id: string; location_id: string; amount_money: { amount: number; currency: string }; device_id: string }) {
    return this.once(`terminal:${key}`, () => {
      const checkout: TerminalCheckout = { id: this.id("TC"), status: "PENDING", order_id: input.order_id, location_id: input.location_id, amount_money: input.amount_money, device_options: { device_id: input.device_id } }
      this.terminal.set(checkout.id, checkout)
      return checkout
    })
  }
  /** What a real Terminal does when the buyer taps: pays the order and completes the checkout. */
  completeTerminal(checkoutId: string) {
    const tc = this.terminal.get(checkoutId)!
    const payment: SquarePaymentRecord = { id: this.id("PAY"), status: "COMPLETED", order_id: tc.order_id, location_id: tc.location_id, amount_money: tc.amount_money, source_type: "CARD" }
    this.payments.set(payment.id, payment)
    const order = this.posOrders.get(tc.order_id!)!
    order.state = "COMPLETED"
    order.version = (order.version ?? 1) + 1
    order.tenders = [{ id: `T-${payment.id}`, payment_id: payment.id }]
    tc.status = "COMPLETED"
    tc.payment_ids = [payment.id]
  }
  async getTerminalCheckout(_merchantId: string, id: string) {
    const tc = this.terminal.get(id)
    if (!tc) throw new SquareApiError(404, "NOT_FOUND")
    return tc
  }
  async cancelTerminalCheckout(_merchantId: string, id: string) {
    const tc = this.terminal.get(id)
    if (!tc) throw new SquareApiError(404, "NOT_FOUND")
    if (tc.status === "PENDING") tc.status = "CANCELED"
    return tc
  }
  async refundPayment(_merchantId: string, input: { idempotency_key: string; payment_id: string; amount_money: { amount: number; currency: string }; reason?: string }) {
    return this.once(`refund:${input.idempotency_key}`, () => {
      this.calls.push(`refund:${input.payment_id}:${input.amount_money.amount}`)
      const p = this.payments.get(input.payment_id)
      if (!p || p.status !== "COMPLETED") throw new SquareApiError(400, "INVALID_REQUEST_ERROR")
      const refund: SquareRefundRecord = { id: this.id("REF"), status: "PENDING", payment_id: input.payment_id, order_id: p.order_id, amount_money: input.amount_money }
      this.refunds.set(refund.id, refund)
      return refund
    })
  }
  async getRefund(_merchantId: string, id: string) {
    const r = this.refunds.get(id)
    if (!r) throw new SquareApiError(404, "NOT_FOUND")
    return r
  }
  async getGiftCardByGan(_merchantId: string, gan: string) {
    if (gan !== "7783320000000000") throw new SquareApiError(404, "NOT_FOUND")
    return { id: "GC1", state: "ACTIVE", gan, balance_money: { amount: 2500, currency: "USD" } }
  }
  async listDevices() {
    return [{ id: "DEV1", attributes: { name: "Counter", type: "TERMINAL" }, status: { category: "AVAILABLE" } }]
  }
  deviceCodes: { id: string; name: string; status: string; device_id?: string; location_id: string; product_type: string }[] = []
  async listDeviceCodes() {
    return this.deviceCodes
  }
  async createDeviceCode(_merchantId: string, key: string, input: { name: string; location_id: string }) {
    return this.once(`device-code:${key}`, () => {
      this.calls.push(`deviceCode:${input.location_id}`)
      const code = { id: this.id("DC"), name: input.name, location_id: input.location_id, product_type: "TERMINAL_API", status: "UNPAIRED" }
      this.deviceCodes.push(code)
      return { ...code, code: "EMXBKP", pair_by: "2026-12-04T10:05:00Z" }
    })
  }
  /** Square: Terminal refunds are for Interac payments only; anything else is a 400. */
  async createTerminalRefund(_merchantId: string, key: string, input: { payment_id: string; amount_money: { amount: number; currency: string }; device_id: string; reason: string }) {
    return this.once(`terminal-refund:${key}`, () => {
      this.calls.push(`terminalRefund:${input.payment_id}:${input.amount_money.amount}`)
      if (input.amount_money.currency !== "CAD") throw new SquareApiError(400, "INVALID_REQUEST_ERROR")
      const refund: TerminalRefundRecord = { id: this.id("TR"), status: "PENDING", payment_id: input.payment_id, amount_money: input.amount_money, device_id: input.device_id }
      this.terminalRefunds.set(refund.id, refund)
      return refund
    })
  }
  /** What the Terminal reports when the buyer taps (COMPLETED) or walks away (CANCELED). */
  finishTerminalRefund(id: string, status: "COMPLETED" | "CANCELED") {
    const r = this.terminalRefunds.get(id)!
    r.status = status
    if (status === "COMPLETED") r.refund_id = `REF-${id}`
  }
  async getTerminalRefund(_merchantId: string, id: string) {
    const r = this.terminalRefunds.get(id)
    if (!r) throw new SquareApiError(404, "NOT_FOUND")
    return r
  }
  async cancelTerminalRefund(_merchantId: string, id: string) {
    const r = this.terminalRefunds.get(id)
    if (!r) throw new SquareApiError(404, "NOT_FOUND")
    if (r.status === "PENDING") r.status = "CANCELED"
    return r
  }
  /** What Square does when the Terminal checkout times out or the buyer cancels. */
  cancelTerminalAs(checkoutId: string, reason: "TIMED_OUT" | "BUYER_CANCELED") {
    const tc = this.terminal.get(checkoutId)!
    tc.status = "CANCELED"
    tc.cancel_reason = reason
  }
  async listCashDrawerShifts() {
    return { shifts: [] }
  }
}
