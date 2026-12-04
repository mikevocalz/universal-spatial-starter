import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"

import { grantOrder } from "../digital"

// A placed order's downloads and gift cards are granted to its customer once
// (src/digital.ts grantOrder skips a unit that is already granted).
export default async function digitalOrder({ event, container }: SubscriberArgs<{ id: string }>) {
  await grantOrder(container, event.data.id)
}

export const config: SubscriberConfig = {
  event: "order.placed",
  context: { subscriberId: "digital-order" },
}
