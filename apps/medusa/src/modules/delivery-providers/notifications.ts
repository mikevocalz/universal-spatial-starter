// The narrow port delivery dispatch uses to tell the customer what happened.
// It mirrors the producer contract of the transactional messaging outbox
// (#126, apps/medusa/src/modules/business-notifications/outbox.ts on
// feat/medusa-complete-transactional-messaging): an event from the order
// catalogue, the order id as subject, and a stable occurrence id, with no
// contact details or message text. The outbox decides channels and consent.
//
// The occurrence id is the Medusa fulfillment id. #126's own subscriber on
// shipment.created / delivery.created uses the same occurrence, so a dispatch
// that both moves the Medusa fulfillment and calls this port still produces
// one message per stage.
//
// Until #126 is on main nothing implements the outbox here, so the default
// notifier records that a message was due and sends nothing.

/** The subset of #126's ORDER_EVENTS a delivery produces. */
export type DeliveryNotificationEvent = "out_for_delivery" | "delivered"

export type DeliveryNotification = {
  event: DeliveryNotificationEvent
  /** Medusa order id (order_…). */
  orderId: string
  /** Medusa fulfillment id: stable across webhook retries and replays. */
  occurrenceId: string
  customerId?: string | null
  displayId?: string | number | null
}

export interface DeliveryNotifier {
  notify(notification: DeliveryNotification): Promise<void>
}

/** Container key a process may register a notifier under. */
export const DELIVERY_NOTIFIER = "deliveryNotifier"

/**
 * Adapts #126's `enqueueNotification(db, input)` to this port. Pass the
 * function and the connection; nothing else of the outbox is imported here.
 */
export function outboxDeliveryNotifier<Db>(
  enqueue: (
    db: Db,
    input: {
      event: DeliveryNotificationEvent
      subjectId: string
      occurrenceId: string
      customerId?: string | null
      context?: { displayId?: string | number }
    },
  ) => Promise<unknown>,
  db: Db,
): DeliveryNotifier {
  return {
    async notify(n) {
      await enqueue(db, {
        event: n.event,
        subjectId: n.orderId,
        occurrenceId: n.occurrenceId,
        customerId: n.customerId ?? null,
        context: n.displayId == null ? {} : { displayId: n.displayId },
      })
    },
  }
}

/** The notifier used while no outbox is registered: logs that a message was due. */
export function loggingDeliveryNotifier(logger: { info(message: string): void }): DeliveryNotifier {
  return {
    async notify(n) {
      logger.info(`[delivery] ${n.event} due for ${n.orderId} (occurrence ${n.occurrenceId}); no notification outbox is registered`)
    },
  }
}
