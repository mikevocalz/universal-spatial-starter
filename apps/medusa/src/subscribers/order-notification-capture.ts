import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"

import { notificationCaptureEnabled } from "../modules/business-notifications/outbox"
import { enqueueOrderEvent } from "../modules/business-notifications/producers"
import { outboxConnection } from "../modules/business-notifications/runtime"

/** Order accepted: one notification per order (the order id is the occurrence). Sends nothing itself. */
export default async function orderNotificationCapture({ event, container }: SubscriberArgs<{ id: string }>) {
  if (!notificationCaptureEnabled(process.env)) return
  await enqueueOrderEvent(container, outboxConnection(container), { event: "order_accepted", orderId: event.data.id, occurrenceId: event.data.id })
}

export const config: SubscriberConfig = {
  event: "order.placed",
  context: { subscriberId: "business-order-notification-capture" },
}
