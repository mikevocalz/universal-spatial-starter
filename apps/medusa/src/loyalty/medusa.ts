// Medusa glue for the loyalty ledger: resolves the database, reads orders and
// refunds through Query, and turns Medusa events into ledger calls. The
// merchant is the loyalty program bound to the order's sales channel, so an
// order only ever touches its own merchant's books.
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { loyaltyLedger, type LedgerDb, type Result } from "./ledger"
import type { LoyaltyProgram } from "./policy"

export function ledgerDb(container: MedusaContainer): LedgerDb {
  return container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as unknown as LedgerDb
}

export function loyalty(container: MedusaContainer) {
  return loyaltyLedger(ledgerDb(container))
}

/**
 * True for "relation does not exist": the loyalty tables arrive with
 * `medusa db:migrate` (src/migration-scripts/loyalty-ledger.ts). Until then
 * there is no program, so events and jobs have nothing to do.
 */
export function tablesMissing(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === "42P01"
}

export async function programForSalesChannel(container: MedusaContainer, salesChannelId: string | null | undefined): Promise<LoyaltyProgram | null> {
  if (!salesChannelId) return null
  try {
    return await loyalty(container).programForSalesChannel(salesChannelId)
  } catch (error) {
    if (tablesMissing(error)) return null
    throw error
  }
}

type OrderFacts = {
  id: string
  customer_id?: string | null
  sales_channel_id?: string | null
  currency_code: string
  created_at: string | Date
  status?: string | null
  item_subtotal?: unknown
  discount_subtotal?: unknown
  total?: unknown
  summary?: { original_order_total?: unknown } | null
}

async function orderFacts(container: MedusaContainer, orderId: string): Promise<OrderFacts | undefined> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "order",
    fields: ["id", "customer_id", "sales_channel_id", "currency_code", "created_at", "status", "item_subtotal", "discount_subtotal", "total", "summary.*"],
    filters: { id: orderId },
  })
  return data[0] as OrderFacts | undefined
}

const num = (value: unknown) => (typeof value === "number" ? value : Number(value ?? 0)) || 0

/** Eligible spend: item subtotal after item discounts, before tax and shipping. */
export function eligibleSpend(order: Pick<OrderFacts, "item_subtotal" | "discount_subtotal">): number {
  return Math.max(0, num(order.item_subtotal) - num(order.discount_subtotal))
}

export type Outcome = Result

/** order.placed: earns once for the order's customer under its sales channel's program. */
export async function earnForPlacedOrder(container: MedusaContainer, orderId: string): Promise<Outcome> {
  const order = await orderFacts(container, orderId)
  if (!order) return { created: false, skipped: "order_not_found" }
  if (!order.customer_id) return { created: false, skipped: "guest_order" }
  if (order.status === "canceled") return { created: false, skipped: "order_canceled" }
  const program = await programForSalesChannel(container, order.sales_channel_id)
  if (!program) return { created: false, skipped: "no_program" }
  return loyalty(container).earnForOrder({
    merchantId: program.merchant_id,
    customerId: order.customer_id,
    orderId: order.id,
    eligibleAmount: eligibleSpend(order),
    // What the order came to when placed: a refund lowers `total` (it adds a
    // credit line), so the original order total is the stable basis.
    orderTotal: num(order.summary?.original_order_total ?? order.total),
    currencyCode: order.currency_code,
    occurredAt: new Date(order.created_at),
  })
}

/** order.canceled: takes back whatever the order earned and has not already been reversed. */
export async function reverseForCanceledOrder(container: MedusaContainer, orderId: string, occurredAt = new Date()): Promise<Outcome> {
  const order = await orderFacts(container, orderId)
  if (!order) return { created: false, skipped: "order_not_found" }
  const program = await programForSalesChannel(container, order.sales_channel_id)
  if (!program) return { created: false, skipped: "no_program" }
  return loyalty(container).reverseOrder({
    merchantId: program.merchant_id, orderId: order.id, eventKey: `cancel:${order.id}`, cancelled: true, occurredAt,
  })
}

type Refund = { id: string; amount?: unknown; raw_amount?: { value?: unknown } | null; created_at: string | Date }
type PaymentRow = { id: string; payment_collection?: { order?: { id?: string } | null } | null }
type OrderRefunds = OrderFacts & { payment_collections?: ({ payments?: ({ refunds?: (Refund | null)[] | null } | null)[] | null } | null)[] | null }

/**
 * payment.refunded: for each refund on the order (oldest first) brings the
 * reversal up to the share of the order total refunded so far. Each refund id
 * is its own idempotency key, and the cumulative target means replays and
 * events handled out of order end at the same balance.
 */
export async function reverseForRefundedPayment(container: MedusaContainer, paymentId: string): Promise<Outcome[]> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: payments } = await query.graph({ entity: "payment", fields: ["id", "payment_collection.order.id"], filters: { id: paymentId } })
  const orderId = (payments[0] as PaymentRow | undefined)?.payment_collection?.order?.id
  if (!orderId) return [{ created: false, skipped: "order_not_found" }]
  const { data } = await query.graph({
    entity: "order",
    fields: ["id", "sales_channel_id", "currency_code", "created_at", "payment_collections.payments.refunds.id",
      "payment_collections.payments.refunds.amount", "payment_collections.payments.refunds.raw_amount", "payment_collections.payments.refunds.created_at"],
    filters: { id: orderId },
  })
  const order = data[0] as OrderRefunds | undefined
  if (!order) return [{ created: false, skipped: "order_not_found" }]
  const program = await programForSalesChannel(container, order.sales_channel_id)
  if (!program) return [{ created: false, skipped: "no_program" }]
  const refunds = (order.payment_collections ?? [])
    .flatMap((c) => c?.payments ?? [])
    .flatMap((p) => p?.refunds ?? [])
    .filter((r): r is Refund => Boolean(r?.id))
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime() || a.id.localeCompare(b.id))
  const ledger = loyalty(container)
  const outcomes: Outcome[] = []
  let refunded = 0
  for (const refund of refunds) {
    refunded += num(refund.raw_amount?.value ?? refund.amount)
    outcomes.push(await ledger.reverseOrder({
      merchantId: program.merchant_id, orderId: order.id, eventKey: `refund:${refund.id}`, refundedTotal: refunded,
      occurredAt: new Date(refund.created_at),
    }))
  }
  return outcomes
}
