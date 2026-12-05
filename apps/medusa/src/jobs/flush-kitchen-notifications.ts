import type { MedusaContainer } from "@medusajs/framework/types"

import { restaurantEnabled } from "../restaurant"
import { flushKitchenNotifications } from "../workflows/restaurant/kitchen-notifications"

// Offers kitchen notifications the notification port has not taken yet
// (src/workflows/restaurant/kitchen-notifications.ts). Scheduled job shape
// from Medusa's docs: https://docs.medusajs.com/learn/fundamentals/scheduled-jobs
export default async function job(container: MedusaContainer) {
  if (!restaurantEnabled()) return
  await flushKitchenNotifications(container)
}

export const config = {
  name: "flush-kitchen-notifications",
  schedule: "* * * * *",
}
