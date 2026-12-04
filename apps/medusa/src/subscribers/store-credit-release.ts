import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"

import { releaseOrderCredit } from "../store-credit"

// A cancelled order gives back what it took from gift cards and store credit
// (once per credit line, src/store-credit.ts releaseOrderCredit).
export default async function storeCreditRelease({ event, container }: SubscriberArgs<{ id: string }>) {
  await releaseOrderCredit(container, event.data.id)
}

export const config: SubscriberConfig = {
  event: "order.canceled",
  context: { subscriberId: "store-credit-release" },
}
