import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"

import { suppressRemindersForOrder } from "../marketing/sends"

// A bag that became an order needs no reminder: its pending abandoned-cart
// send is suppressed. Dispatch also re-reads the cart before enqueueing, so a
// reminder dispatched before this runs is still held back.
export default async function marketingOrderPlaced({ event, container }: SubscriberArgs<{ id: string }>) {
  await suppressRemindersForOrder(container, event.data.id)
}

export const config: SubscriberConfig = {
  event: "order.placed",
  context: { subscriberId: "marketing-order-placed" },
}
