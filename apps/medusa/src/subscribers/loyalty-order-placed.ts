import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"

import { earnForPlacedOrder } from "../loyalty/medusa"

// Earns loyalty points for a placed order, once. Medusa emits order.placed
// after the checkout workflow commits, and the Postgres event bus delivers it
// at least once; the ledger's `earn:order:<id>` key turns every redelivery
// into a no-op. Orders in a sales channel with no enabled program, guest
// orders and non-members earn nothing.
export default async function loyaltyOrderPlaced({ event, container }: SubscriberArgs<{ id: string }>) {
  await earnForPlacedOrder(container, event.data.id)
}

export const config: SubscriberConfig = {
  event: "order.placed",
  context: { subscriberId: "loyalty-order-placed" },
}
