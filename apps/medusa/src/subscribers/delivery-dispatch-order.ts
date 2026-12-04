import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"

import { dispatchDeliveryWorkflow } from "../workflows/dispatch-delivery"

// Courier orders are dispatched as soon as they are placed, while the quote
// the shopper accepted is still valid. The Postgres event bus delivers each
// event at least once; dispatchOrder returns an existing dispatch unchanged,
// so a replay books nothing twice. Orders with no courier or own-driver
// shipping method are left alone (manual and white-glove fulfilment).
export default async function deliveryDispatchOrder({ event, container }: SubscriberArgs<{ id: string }>) {
  await dispatchDeliveryWorkflow(container).run({ input: { order_id: event.data.id } })
}

export const config: SubscriberConfig = {
  event: "order.placed",
  context: { subscriberId: "delivery-dispatch-order" },
}
