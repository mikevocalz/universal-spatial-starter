import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"

import { attachCartOrder } from "../ticketing-online"

// An online order with tickets: the holds the cart confirmed at checkout
// (src/workflows/hooks/white-glove-guard.ts) become sold tickets with
// credentials, and their delivery is queued. The recipe sends tickets from an
// order.placed subscriber too (step 13). Idempotent, so a redelivered event
// changes nothing.
export default async function ticketingOrder({ event, container }: SubscriberArgs<{ id: string }>) {
  await attachCartOrder(container, event.data.id)
}

export const config: SubscriberConfig = {
  event: "order.placed",
  context: { subscriberId: "ticketing-order" },
}
