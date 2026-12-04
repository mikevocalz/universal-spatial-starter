import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { enqueueSale } from "../modules/square-sync/engine"
import { squareSyncDb } from "../square-sync"

// An online sale at a Medusa-owned stock location becomes a Square inventory
// adjustment (outbox, sent by the process-square-sync job). The order's
// reservations say which inventory item left which location; the idempotency
// key per order line means a redelivered order.placed queues nothing new.
export default async function squareSale({ event, container }: SubscriberArgs<{ id: string }>) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: orders } = await query.graph({ entity: "order", fields: ["id", "created_at", "items.id"], filters: { id: event.data.id } })
  const order = orders[0] as { id: string; created_at: string | Date; items?: ({ id: string } | null)[] | null } | undefined
  const lineIds = (order?.items ?? []).flatMap((item) => (item ? [item.id] : []))
  if (!order || !lineIds.length) return
  const { data: reservations } = await query.graph({
    entity: "reservation",
    fields: ["line_item_id", "location_id", "inventory_item_id", "quantity"],
    filters: { line_item_id: lineIds },
  })
  const lines = (reservations as { line_item_id: string | null; location_id: string; inventory_item_id: string; quantity: number }[]).flatMap((r) =>
    r.line_item_id ? [{ lineId: `${r.line_item_id}:${r.inventory_item_id}`, inventoryItemId: r.inventory_item_id, stockLocationId: r.location_id, quantity: Number(r.quantity) }] : []
  )
  if (lines.length) await enqueueSale(squareSyncDb(container), { orderId: order.id, lines, occurredAt: new Date(order.created_at) })
}

export const config: SubscriberConfig = {
  event: "order.placed",
  context: { subscriberId: "square-sale" },
}
