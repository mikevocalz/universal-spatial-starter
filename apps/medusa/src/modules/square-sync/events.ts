import { z } from "@medusajs/framework/zod"

// Square webhook payloads, as documented in the Webhooks reference
// (https://developer.squareup.com/reference/square/webhooks). Only the fields
// the sync uses are read; anything malformed is rejected before it reaches the
// inbox, so a stored event can always be replayed.

const iso = z.string().refine((v) => !Number.isNaN(Date.parse(v)), "timestamp")
const id = z.string().min(1).max(192)
const money = z.object({ amount: z.number().int().nonnegative().safe(), currency: z.string().regex(/^[A-Z]{3}$/) })

export const envelopeSchema = z.object({
  merchant_id: id,
  type: z.string().min(1).max(128),
  event_id: id,
  created_at: iso,
  data: z.object({ type: z.string().optional(), id: z.string().optional(), object: z.record(z.string(), z.unknown()).optional() }).optional(),
})
export type SquareEnvelope = z.infer<typeof envelopeSchema>

const inventoryCount = z.object({
  catalog_object_id: id,
  catalog_object_type: z.string().optional(),
  state: z.string(),
  location_id: id,
  quantity: z.string().regex(/^-?\d+(\.\d+)?$/),
  calculated_at: iso,
})
const orderRef = z.object({ order_id: id, version: z.number().int().nonnegative(), location_id: id.optional(), state: z.string().min(1) })
const payment = z.object({
  id,
  order_id: id,
  location_id: id.optional(),
  amount_money: money,
  status: z.string().min(1),
  updated_at: iso,
})
const refund = z.object({
  id,
  payment_id: id,
  order_id: id.optional(),
  amount_money: money,
  status: z.string().min(1),
  updated_at: iso,
})
const customer = z.object({ id, version: z.number().int().nonnegative().optional(), email_address: z.string().max(320).optional() })
// Terminal API webhooks (https://developer.squareup.com/reference/square/terminal-api/webhooks).
// Only the id and status are used: pos.ts re-reads the checkout and the payment
// from Square before anything is settled, so the webhook body is never trusted for money.
const terminalStatus = z.enum(["PENDING", "IN_PROGRESS", "CANCEL_REQUESTED", "CANCELED", "COMPLETED"])
const terminalCheckout = z.object({ id, status: terminalStatus, updated_at: iso })
const terminalRefund = z.object({ id, status: terminalStatus, updated_at: iso })

export type InventoryCount = z.infer<typeof inventoryCount>
export type SquarePayment = z.infer<typeof payment>
export type SquareRefund = z.infer<typeof refund>
export type OrderRef = z.infer<typeof orderRef>
export type SquareCustomer = z.infer<typeof customer>
export type TerminalCheckoutEvent = z.infer<typeof terminalCheckout>
export type TerminalRefundEvent = z.infer<typeof terminalRefund>

export type SyncEvent =
  | { kind: "inventory_counts"; counts: InventoryCount[] }
  | { kind: "order"; order: OrderRef }
  | { kind: "payment"; payment: SquarePayment }
  | { kind: "refund"; refund: SquareRefund }
  | { kind: "customer"; customer: SquareCustomer; deleted: boolean }
  | { kind: "terminal_checkout"; checkout: TerminalCheckoutEvent }
  | { kind: "terminal_refund"; refund: TerminalRefundEvent }
  | { kind: "catalog_changed" }
  | { kind: "authorization_revoked" }
  | { kind: "unsupported" }

const object = (envelope: SquareEnvelope) => envelope.data?.object ?? {}

/** Reads the business payload of a stored envelope. Throws on a malformed supported event. */
export function readSyncEvent(envelope: SquareEnvelope): SyncEvent {
  const o = object(envelope)
  switch (envelope.type) {
    case "inventory.count.updated":
      return { kind: "inventory_counts", counts: z.array(inventoryCount).min(1).parse(o.inventory_counts) }
    case "order.created":
      return { kind: "order", order: orderRef.parse(o.order_created) }
    case "order.updated":
      return { kind: "order", order: orderRef.parse(o.order_updated) }
    case "payment.created":
    case "payment.updated":
      return { kind: "payment", payment: payment.parse(o.payment) }
    case "refund.created":
    case "refund.updated":
      return { kind: "refund", refund: refund.parse(o.refund) }
    case "customer.created":
    case "customer.updated":
    case "customer.deleted":
      return { kind: "customer", customer: customer.parse(o.customer), deleted: envelope.type === "customer.deleted" }
    case "terminal.checkout.created":
    case "terminal.checkout.updated":
      return { kind: "terminal_checkout", checkout: terminalCheckout.parse(o.checkout) }
    case "terminal.refund.created":
    case "terminal.refund.updated":
      return { kind: "terminal_refund", refund: terminalRefund.parse(o.refund) }
    case "catalog.version.updated":
      return { kind: "catalog_changed" }
    case "oauth.authorization.revoked":
      return { kind: "authorization_revoked" }
    default:
      return { kind: "unsupported" }
  }
}

/** Parses and validates a raw webhook body; null when it is not a well-formed supported event. */
export function parseSquareWebhook(raw: string): SquareEnvelope | null {
  let json: unknown
  try {
    json = JSON.parse(raw)
  } catch {
    return null
  }
  const envelope = envelopeSchema.safeParse(json)
  if (!envelope.success) return null
  try {
    readSyncEvent(envelope.data)
  } catch {
    return null
  }
  return envelope.data
}
