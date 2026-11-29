import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { cancelOrderWorkflow } from "@medusajs/medusa/core-flows"

// Stock is reserved when the cart completes, in the same workflow that
// authorises the payment, and the reservation is compensated if anything in
// it fails (@medusajs/core-flows dist/cart/workflows/complete-cart.js:
// reserveInventoryStep before authorizePaymentSessionStep). Payment is
// authorised at checkout and captured when the order ships (src/env.ts,
// capture: false). Stripe keeps an online card authorisation for 7 days
// (https://docs.stripe.com/payments/place-a-hold-on-a-payment-method), so an
// order still unshipped and uncaptured after AUTHORIZATION_DAYS is cancelled
// with cancelOrderWorkflow, which cancels the payment and deletes the order's
// reservations (dist/order/workflows/cancel-order.js). That is the timeout.
export const AUTHORIZATION_DAYS = 6

type OrderRow = {
  id: string
  status: string
  created_at: string | Date
  fulfillments?: ({ id: string } | null)[] | null
  payment_collections?: ({ status: string } | null)[] | null
}

export async function cancelExpiredAuthorizations(container: MedusaContainer, now = new Date()): Promise<string[]> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const cutoff = new Date(now.getTime() - AUTHORIZATION_DAYS * 24 * 60 * 60 * 1000)
  const { data } = await query.graph({
    entity: "order",
    fields: ["id", "status", "created_at", "fulfillments.id", "payment_collections.status"],
    filters: { status: "pending", created_at: { $lt: cutoff } },
  })
  const stale = (data as OrderRow[]).filter(
    (o) => !(o.fulfillments ?? []).length && (o.payment_collections ?? []).some((p) => p?.status === "authorized"),
  )
  const cancelled: string[] = []
  for (const order of stale) {
    try {
      await cancelOrderWorkflow(container).run({ input: { order_id: order.id } })
      cancelled.push(order.id)
    } catch (error) {
      // One order that cannot be cancelled must not stop the rest; the next run retries it.
      logger.error(`cancel-expired-authorizations: ${order.id}: ${(error as Error).message}`)
    }
  }
  if (cancelled.length) logger.info(`cancel-expired-authorizations: cancelled ${cancelled.join(", ")}`)
  return cancelled
}

export default async function job(container: MedusaContainer) {
  await cancelExpiredAuthorizations(container)
}

export const config = {
  name: "cancel-expired-authorizations",
  schedule: "0 * * * *",
}
