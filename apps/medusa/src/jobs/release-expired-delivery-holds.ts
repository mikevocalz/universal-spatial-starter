import type { MedusaContainer } from "@medusajs/framework/types"

import type { Booking } from "../modules/delivery-slot/service"
import { deliverySlots } from "../white-glove"

// An expired hold already stops counting against capacity the moment it
// lapses (schedule.ts, takesCapacity). This job marks it released so the
// bookings table says so too. Scheduled job shape from Medusa's docs:
// https://docs.medusajs.com/learn/fundamentals/scheduled-jobs
export async function releaseExpiredDeliveryHolds(container: MedusaContainer, now = new Date()): Promise<number> {
  const service = deliverySlots(container)
  const expired = (await service.listDeliveryBookings({ status: "held", expires_at: { $lte: now } })) as unknown as Booking[]
  if (expired.length) await service.updateDeliveryBookings(expired.map((b) => ({ id: b.id, status: "released" as const })))
  return expired.length
}

export default async function job(container: MedusaContainer) {
  await releaseExpiredDeliveryHolds(container)
}

export const config = {
  name: "release-expired-delivery-holds",
  schedule: "*/5 * * * *",
}
