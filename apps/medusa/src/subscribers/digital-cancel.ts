import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"

import { revokeOrder } from "../digital"

// A cancelled order closes its downloads and stops its gift cards.
export default async function digitalCancel({ event, container }: SubscriberArgs<{ id: string }>) {
  await revokeOrder(container, event.data.id)
}

export const config: SubscriberConfig = {
  event: "order.canceled",
  context: { subscriberId: "digital-cancel" },
}
