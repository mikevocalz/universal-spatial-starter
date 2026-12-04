import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"

import { registerPickupOrder } from "../pickup"

// A placed order with a showroom or curbside method gets its pickup record,
// and its reservations move to the pickup location (src/pickup.ts).
export default async function pickupOrder({ event, container }: SubscriberArgs<{ id: string }>) {
  await registerPickupOrder(container, event.data.id)
}

export const config: SubscriberConfig = {
  event: "order.placed",
  context: { subscriberId: "pickup-order" },
}
