import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import type { Booking } from "../modules/delivery-slot/service"
import { deliverySlots } from "../white-glove"

// Writes the order id onto the slot booking the cart confirmed at checkout
// (src/workflows/hooks/white-glove-guard.ts). The booking already counts
// against capacity; this makes it findable from the order. Order to cart goes
// through Medusa's order-cart link (Query, entity "order", field "cart.id").
export default async function deliverySlotOrder({ event, container }: SubscriberArgs<{ id: string }>) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "order", fields: ["id", "cart.id"], filters: { id: event.data.id } })
  const cartId = (data[0] as { cart?: { id?: string } | null } | undefined)?.cart?.id
  if (!cartId) return
  const service = deliverySlots(container)
  const bookings = (await service.listDeliveryBookings({ cart_id: cartId, status: "confirmed", order_id: null })) as unknown as Booking[]
  if (bookings.length) await service.updateDeliveryBookings(bookings.map((b) => ({ id: b.id, order_id: event.data.id })))
}

export const config: SubscriberConfig = {
  event: "order.placed",
  context: { subscriberId: "delivery-slot-order" },
}
