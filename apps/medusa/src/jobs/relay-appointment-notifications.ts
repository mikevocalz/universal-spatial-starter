import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { customerByBetterAuthUser, relayAppointmentEvents, type SchedulingEventSource } from "../modules/business-notifications/appointments"
import { notificationCaptureEnabled } from "../modules/business-notifications/outbox"
import { redactText } from "../modules/business-notifications/redact"
import { outboxConnection } from "../modules/business-notifications/runtime"
import { PAYLOAD_MODULE } from "../modules/payload"

// Brings Payload's consultation events (booked, moved, cancelled) into the
// notification outbox, where the dispatch job sends them like order updates.
// Off unless BUSINESS_NOTIFICATION_CAPTURE_ENABLED=true, the same switch as
// the order producers; without Payload configured it reads nothing.
// Scheduled job shape: https://docs.medusajs.com/learn/fundamentals/scheduled-jobs
export default async function job(container: MedusaContainer) {
  if (!notificationCaptureEnabled(process.env)) return
  const source = container.resolve(PAYLOAD_MODULE, { allowUnregistered: true }) as SchedulingEventSource | undefined
  if (!source) return
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const db = outboxConnection(container)
  await relayAppointmentEvents({
    source,
    db,
    customerFor: customerByBetterAuthUser(db),
    warn: (message) => logger.warn(redactText(message)),
  }).catch((error: unknown) => logger.warn(redactText(`business-notifications: appointment relay failed: ${(error as Error).message}`)))
}

export const config = {
  name: "relay-appointment-notifications",
  schedule: "* * * * *",
}
