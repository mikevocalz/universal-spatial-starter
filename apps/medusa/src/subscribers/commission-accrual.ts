import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"

import { accrueOrder } from "../marketplace/ledger"

// Accrues the marketplace's commission on every vendor-owned line of a placed
// order, from a checkout or a converted quote (both emit order.placed).
// Idempotent: a redelivered event writes nothing new.
export default async function commissionAccrual({ event, container }: SubscriberArgs<{ id: string }>) {
  await accrueOrder(container, event.data.id)
}

export const config: SubscriberConfig = {
  event: "order.placed",
  context: { subscriberId: "commission-accrual" },
}
