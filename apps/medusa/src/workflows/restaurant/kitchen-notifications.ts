import type { MedusaContainer } from "@medusajs/framework/types"

import { restaurant } from "../../restaurant"
import type { CustomerOrderEvent } from "../../modules/restaurant/kitchen-state"
import { kitchenNotifier, type KitchenNotifier } from "../../modules/restaurant/notifications"
import type { Ticket, TicketEvent } from "../../modules/restaurant/service"
import { enqueueNotification, notificationCaptureEnabled, type OutboxConnection } from "../../modules/business-notifications/outbox"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

/** Capture an event through the consent-aware business outbox; never send from the kitchen workflow. */
export function kitchenOutboxNotifier(
  db: () => OutboxConnection,
  env: Record<string, string | undefined> = process.env,
): KitchenNotifier {
  return {
    async notify(notification) {
      if (!notificationCaptureEnabled(env)) return false
      await enqueueNotification(db(), {
        event: notification.event,
        subjectId: notification.orderId,
        occurrenceId: notification.occurrenceId,
        customerId: notification.customerId,
        context: notification.displayId === null ? {} : { displayId: notification.displayId },
      })
      return true
    },
  }
}

/**
 * Hands pending kitchen notifications to the notification port and marks the
 * ones it accepted. Runs after each change and from a scheduled job, so a
 * notification the port could not take (provider down, not configured yet)
 * is offered again. The event id is the occurrence id, so offering one twice
 * is harmless to an idempotent port.
 */
export async function flushKitchenNotifications(container: MedusaContainer, filter: { ticket_id?: string } = {}, limit = 100): Promise<number> {
  const service = restaurant(container)
  const pending = (await service.listKitchenTicketEvents(
    { notification_event: { $ne: null }, notified_at: null, ...(filter.ticket_id ? { ticket_id: filter.ticket_id } : {}) },
    { take: limit, order: { created_at: "ASC" } },
  )) as unknown as TicketEvent[]
  if (!pending.length) return 0
  const tickets = (await service.listKitchenTickets({ id: [...new Set(pending.map((e) => e.ticket_id))] })) as unknown as Ticket[]
  const byId = new Map(tickets.map((t) => [t.id, t]))
  const notifier = kitchenNotifier(kitchenOutboxNotifier(() => container.resolve<OutboxConnection>(ContainerRegistrationKeys.PG_CONNECTION)))
  let sent = 0
  for (const event of pending) {
    const ticket = byId.get(event.ticket_id)
    if (!ticket) continue
    const accepted = await notifier
      .notify({
        event: event.notification_event as CustomerOrderEvent,
        orderId: ticket.order_id,
        occurrenceId: event.id,
        customerId: ticket.customer_id,
        displayId: ticket.display_id,
      })
      .catch(() => false)
    if (!accepted) continue
    await service.updateKitchenTicketEvents({ id: event.id, notified_at: new Date() })
    sent++
  }
  return sent
}
