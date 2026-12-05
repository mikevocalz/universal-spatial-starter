// Turns Medusa's order and fulfilment events into outbox notifications.
//
// Medusa emits these events from its workflows only once the workflow has
// succeeded (grouped events are released after commit), and the Postgres
// event bus (src/modules/event-bus-postgres) delivers each to each
// subscriber at least once, recording completion per subscriber. A failed or
// rolled-back checkout or fulfilment therefore emits nothing, and a replayed
// event enqueues the same occurrence again, which is a no-op.
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { readRestaurantContext, restaurantEnabled } from "../../restaurant"

import type { CustomerOrderEvent } from "./events"
import { enqueueNotification, type EnqueueResult, type OutboxConnection } from "./outbox"

type OrderFacts = { id: string; customer_id?: string | null; display_id?: number | string | null; metadata?: unknown }

async function orderFacts(container: MedusaContainer, orderId: string): Promise<OrderFacts | undefined> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "order", fields: ["id", "customer_id", "display_id", "metadata"], filters: { id: orderId } })
  return data[0] as OrderFacts | undefined
}

export type FulfillmentFacts = { orderId: string | undefined; pickup: boolean; kitchenManaged: boolean }

type FulfillmentRow = {
  id: string
  metadata?: { kitchen_ticket_id?: unknown } | null
  order?: { id?: string } | null
  shipping_option?: { service_zone?: { fulfillment_set?: { type?: string } | null } | null } | null
}

/** The order a fulfilment belongs to, and whether it is a pickup (its fulfilment set's type is "pickup"). */
export async function fulfillmentFacts(container: MedusaContainer, fulfillmentId: string): Promise<FulfillmentFacts> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "fulfillment",
    fields: ["id", "metadata", "order.id", "shipping_option.service_zone.fulfillment_set.type"],
    filters: { id: fulfillmentId },
  })
  const row = data[0] as FulfillmentRow | undefined
  return { orderId: row?.order?.id ?? undefined, pickup: row?.shipping_option?.service_zone?.fulfillment_set?.type === "pickup", kitchenManaged: typeof row?.metadata?.kitchen_ticket_id === "string" }
}

/** Which customer event a fulfilment event is, if any. */
export function fulfillmentNotificationEvent(medusaEvent: string, pickup: boolean, kitchenManaged = false): CustomerOrderEvent | undefined {
  // Kitchen emits ready and dispatched from its own durable transition events.
  // Leave actual delivery confirmation with the fulfilment subscriber.
  if (kitchenManaged && medusaEvent !== "delivery.created") return undefined
  switch (medusaEvent) {
    case "order.fulfillment_created":
      return pickup ? "ready_for_pickup" : undefined
    case "shipment.created":
      return pickup ? undefined : "out_for_delivery"
    case "delivery.created":
      return "delivered"
    default:
      return undefined
  }
}

export async function enqueueOrderEvent(
  container: MedusaContainer,
  db: OutboxConnection,
  input: { event: CustomerOrderEvent; orderId: string; occurrenceId: string },
): Promise<EnqueueResult | undefined> {
  const order = await orderFacts(container, input.orderId)
  if (!order) return undefined
  // A restaurant checkout received the order; only the kitchen may accept it.
  if (input.event === "order_accepted" && restaurantEnabled() && readRestaurantContext(order.metadata)) return undefined
  return enqueueNotification(db, {
    event: input.event,
    subjectId: order.id,
    occurrenceId: input.occurrenceId,
    customerId: order.customer_id ?? null,
    context: order.display_id == null ? {} : { displayId: order.display_id },
  })
}
