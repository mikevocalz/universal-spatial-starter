import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"

import { dispatchDeliveryWorkflow } from "../workflows/dispatch-delivery"

// Local deliveries join the queue as soon as the order is placed. The
// Postgres event bus delivers each event at least once; dispatchOrder returns
// an existing dispatch unchanged, so a replay opens nothing twice. Orders with
// no own-driver shipping method are left alone (parcel and white-glove).
export default async function deliveryDispatchOrder({ event, container }: SubscriberArgs<{ id: string }>) {
  await dispatchDeliveryWorkflow(container).run({ input: { order_id: event.data.id } })
}

export const config: SubscriberConfig = {
  event: "order.placed",
  context: { subscriberId: "delivery-dispatch-order" },
}
