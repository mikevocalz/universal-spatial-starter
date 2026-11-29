import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"

import type { Booking } from "../modules/delivery-slot/service"
import { deliverySlots } from "../white-glove"

// A cancelled order gives its white-glove slot back (security review S3),
// whether staff cancelled it or cancel-expired-authorizations did.
export default async function deliverySlotCancel({ event, container }: SubscriberArgs<{ id: string }>) {
  const service = deliverySlots(container)
  const bookings = (await service.listDeliveryBookings({ order_id: event.data.id, status: "confirmed" })) as unknown as Booking[]
  if (bookings.length) await service.updateDeliveryBookings(bookings.map((b) => ({ id: b.id, status: "released" as const })))
}

export const config: SubscriberConfig = {
  event: "order.canceled",
  context: { subscriberId: "delivery-slot-cancel" },
}
