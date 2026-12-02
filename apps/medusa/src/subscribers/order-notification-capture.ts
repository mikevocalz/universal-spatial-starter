import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { orderNotificationCaptureEnabled, recordOrderAccepted, type OccurrenceConnection } from "../modules/business-notifications/outbox"

/** Post-commit event-bus capture only. No provider is configured or called here. */
export default async function orderNotificationCapture({ event, container }: SubscriberArgs<{ id: string }>) {
  if (!orderNotificationCaptureEnabled(process.env)) return
  await recordOrderAccepted(container.resolve<OccurrenceConnection>(ContainerRegistrationKeys.PG_CONNECTION), event.data.id)
}

export const config: SubscriberConfig = {
  event: "order.placed",
  context: { subscriberId: "business-order-notification-capture" },
}
