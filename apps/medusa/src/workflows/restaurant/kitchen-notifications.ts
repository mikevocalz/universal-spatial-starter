import type { MedusaContainer } from "@medusajs/framework/types"

import { enqueueNotification, notificationCaptureEnabled } from "../../modules/business-notifications/outbox"
import { outboxConnection } from "../../modules/business-notifications/runtime"
import type { CustomerOrderEvent } from "../../modules/restaurant/kitchen-state"
import { kitchenNotifier, pendingNotifier, type KitchenNotifier } from "../../modules/restaurant/notifications"
import { restaurant } from "../../restaurant"

const CUSTOMER_ORDER_EVENTS = new Set<string>(["order_accepted", "ready_for_pickup", "out_for_delivery", "delivered"])
const isCustomerOrderEvent = (value: string | null): value is CustomerOrderEvent => value !== null && CUSTOMER_ORDER_EVENTS.has(value)

/**
 * The kitchen's adapter onto the business notification outbox
 * (src/modules/business-notifications/outbox.ts). Order accepted uses the
 * order id as its occurrence, the same one the order.placed capture uses, so
 * a kitchen that accepts an order does not send a second "order accepted".
 * Ready and on-its-way use the kitchen event id. The hand-over fulfilment is
 * created with no_notification (transition-kitchen-ticket.ts), so Medusa's
 * fulfilment capture does not repeat them.
 */
export function outboxKitchenNotifier(container: MedusaContainer): KitchenNotifier {
  return {
    async notify(n) {
      await enqueueNotification(outboxConnection(container), {
        event: n.event,
        subjectId: n.orderId,
        occurrenceId: n.event === "order_accepted" ? n.orderId : n.occurrenceId,
        customerId: n.customerId,
        context: n.displayId == null ? {} : { displayId: n.displayId },
      })
      return true
    },
  }
}

/** A notifier set with setKitchenNotifier wins; otherwise the outbox when capture is on, else nothing is handed over. */
function activeNotifier(container: MedusaContainer): KitchenNotifier {
  const registered = kitchenNotifier()
  if (registered !== pendingNotifier) return registered
  return notificationCaptureEnabled(process.env) ? outboxKitchenNotifier(container) : pendingNotifier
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
  ))
  if (!pending.length) return 0
  const tickets = (await service.listKitchenTickets({ id: [...new Set(pending.map((e) => e.ticket_id))] }))
  const byId = new Map(tickets.map((t) => [t.id, t]))
  const notifier = activeNotifier(container)
  let sent = 0
  for (const event of pending) {
    const ticket = byId.get(event.ticket_id)
    if (!ticket || !isCustomerOrderEvent(event.notification_event)) continue
    const accepted = await notifier
      .notify({
        event: event.notification_event,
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
