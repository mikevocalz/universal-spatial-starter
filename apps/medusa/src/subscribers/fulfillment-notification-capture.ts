import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"

import { notificationCaptureEnabled } from "../modules/business-notifications/outbox"
import { enqueueOrderEvent, fulfillmentFacts, fulfillmentNotificationEvent } from "../modules/business-notifications/producers"
import { outboxConnection } from "../modules/business-notifications/runtime"

type Data = { id?: string; order_id?: string; fulfillment_id?: string; no_notification?: boolean }

/**
 * Pickup ready (order.fulfillment_created on a pickup fulfilment set),
 * dispatched (shipment.created) and delivered (delivery.created). The
 * fulfilment id is the occurrence, so each fulfilment notifies once per
 * stage. Staff can still tick Medusa's "no notification" on any of them.
 */
export default async function fulfillmentNotificationCapture({ event, container }: SubscriberArgs<Data>) {
  if (!notificationCaptureEnabled(process.env) || event.data.no_notification === true) return
  const fulfillmentId = event.data.fulfillment_id ?? event.data.id
  if (!fulfillmentId) return
  const facts = await fulfillmentFacts(container, fulfillmentId)
  const notification = fulfillmentNotificationEvent(event.name, facts.pickup, facts.kitchenManaged)
  const orderId = event.data.order_id ?? facts.orderId
  if (!notification || !orderId) return
  await enqueueOrderEvent(container, outboxConnection(container), { event: notification, orderId, occurrenceId: fulfillmentId })
}

export const config: SubscriberConfig = {
  event: ["order.fulfillment_created", "shipment.created", "delivery.created"],
  context: { subscriberId: "business-fulfillment-notification-capture" },
}
