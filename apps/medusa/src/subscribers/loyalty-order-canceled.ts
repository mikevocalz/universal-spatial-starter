import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"

import { reverseForCanceledOrder } from "../loyalty/medusa"

// A canceled order gives back everything it earned that a refund has not
// already reversed (key `reversal:cancel:<order>`).
export default async function loyaltyOrderCanceled({ event, container }: SubscriberArgs<{ id: string }>) {
  await reverseForCanceledOrder(container, event.data.id)
}

export const config: SubscriberConfig = {
  event: "order.canceled",
  context: { subscriberId: "loyalty-order-canceled" },
}
