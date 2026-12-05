import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"

import { restaurant, withTicketLock } from "../restaurant"
import { dropOrderKitchenClaims } from "../restaurant-stock"
import { ACTIVE_STATUSES } from "../modules/restaurant/kitchen-state"
import type { Ticket } from "../modules/restaurant/service"

// An order cancelled in Medusa (Admin, the expired-authorisation job) leaves
// the kitchen queue too, so nobody cooks it. A cancellation the kitchen made
// itself already moved the ticket; this then finds nothing active. An order
// cancelled before its ticket moved its stock also drops its checkout's claim
// on the kitchen's stock (src/restaurant-stock.ts).
export default async function kitchenTicketCancel({ event, container }: SubscriberArgs<{ id: string }>) {
  await dropOrderKitchenClaims(container, event.data.id)
  const service = restaurant(container)
  const [found] = (await service.listKitchenTickets({ order_id: event.data.id })) as unknown as Ticket[]
  if (!found) return
  await withTicketLock(container, found.id, async () => {
    const [ticket] = (await service.listKitchenTickets({ id: found.id })) as unknown as Ticket[]
    if (!ticket || !ACTIVE_STATUSES.includes(ticket.status)) return
    await service.updateKitchenTickets({ id: ticket.id, status: "cancelled", version: ticket.version + 1, cancelled_at: new Date(), reason: "Order cancelled" })
    await service.createKitchenTicketEvents({ ticket_id: ticket.id, action: "order_canceled", from_status: ticket.status, to_status: "cancelled" })
  })
}

export const config: SubscriberConfig = {
  event: "order.canceled",
  context: { subscriberId: "kitchen-ticket-cancel" },
}
