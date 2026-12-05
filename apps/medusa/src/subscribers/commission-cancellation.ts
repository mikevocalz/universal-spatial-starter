import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"

import { reverseCanceledOrder } from "../marketplace/ledger"

// Reverses the commission still accrued on an order once it is canceled
// (cancelOrderWorkflow emits order.canceled with { id }). Idempotent per order.
export default async function commissionCancellation({ event, container }: SubscriberArgs<{ id: string }>) {
  await reverseCanceledOrder(container, event.data.id)
}

export const config: SubscriberConfig = {
  event: "order.canceled",
  context: { subscriberId: "commission-cancellation" },
}
