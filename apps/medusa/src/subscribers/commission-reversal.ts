import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"

import { reverseReturn } from "../marketplace/ledger"

// Reverses the commission on what a return brought back, once the return is
// received (confirmReceiveReturnRequestWorkflow emits order.return_received
// with { order_id, return_id }). Idempotent per return.
export default async function commissionReversal({ event, container }: SubscriberArgs<{ order_id: string; return_id: string }>) {
  await reverseReturn(container, event.data.return_id)
}

export const config: SubscriberConfig = {
  event: "order.return_received",
  context: { subscriberId: "commission-reversal" },
}
