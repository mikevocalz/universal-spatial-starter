import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"

import type { Pickup } from "../modules/pickup/service"
import { pickups } from "../pickup"

// A cancelled order leaves the pickup queue. Medusa's cancel workflow already
// released its reservations and refused it if anything was fulfilled.
export default async function pickupCancel({ event, container }: SubscriberArgs<{ id: string }>) {
  const service = pickups(container)
  const rows = (await service.listPickupOrders({ order_id: event.data.id })) as unknown as Pickup[]
  const open = rows.filter((r) => r.status !== "collected" && r.status !== "canceled")
  if (open.length) await service.updatePickupOrders(open.map((r) => ({ id: r.id, status: "canceled" as const })))
}

export const config: SubscriberConfig = {
  event: "order.canceled",
  context: { subscriberId: "pickup-cancel" },
}
