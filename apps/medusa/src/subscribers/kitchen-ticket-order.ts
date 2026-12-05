import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"

import { createKitchenTicketWorkflow } from "../workflows/restaurant/create-kitchen-ticket"

// A placed restaurant order goes to its kitchen's queue once (#130). The
// Postgres event bus delivers at least once; the workflow makes a second
// delivery a no-op (one ticket per order, unique order_id).
export default async function kitchenTicketOrder({ event, container }: SubscriberArgs<{ id: string }>) {
  await createKitchenTicketWorkflow(container).run({ input: { order_id: event.data.id } })
}

export const config: SubscriberConfig = {
  event: "order.placed",
  context: { subscriberId: "kitchen-ticket-order" },
}
