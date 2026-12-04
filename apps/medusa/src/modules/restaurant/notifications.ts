// Notification port for kitchen status changes. Business notifications (#126)
// own delivery: their typed `enqueueNotification` records one notification
// per (event, order, occurrence) and resolves the recipient and consent when
// it sends. This module only says "this happened": the ticket event id is the
// occurrence id, stable across retries, so handing the same event over twice
// is harmless on that side.
//
// With BUSINESS_NOTIFICATION_CAPTURE_ENABLED=true the flush hands events to
// that outbox (outboxKitchenNotifier in src/workflows/restaurant/kitchen-notifications.ts).
// Without it, and with no notifier registered here, events stay pending and
// the retry job (src/jobs/flush-kitchen-notifications.ts) offers them again.
import type { CustomerOrderEvent } from "./kitchen-state"

export type KitchenNotification = {
  event: CustomerOrderEvent
  orderId: string
  /** The kitchen_ticket_event id: stable for this occurrence. */
  occurrenceId: string
  customerId: string | null
  displayId: number | null
}

export interface KitchenNotifier {
  /** True when the notification was accepted; false leaves it pending for a retry. Must be idempotent per occurrenceId. */
  notify(notification: KitchenNotification): Promise<boolean>
}

export const pendingNotifier: KitchenNotifier = { notify: async () => false }

let current: KitchenNotifier = pendingNotifier

export function setKitchenNotifier(notifier: KitchenNotifier | null): void {
  current = notifier ?? pendingNotifier
}

export function kitchenNotifier(): KitchenNotifier {
  return current
}
