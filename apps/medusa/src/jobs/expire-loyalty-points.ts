import type { MedusaContainer } from "@medusajs/framework/types"

import { loyalty, tablesMissing } from "../loyalty/medusa"

// Expires lots whose expiry has passed. Lot expiry comes from when the order
// was placed (src/loyalty/policy.ts expiryFor) and each lot expires once, so
// a late, repeated or overlapping run expires exactly the same points.
// Scheduled job shape: https://docs.medusajs.com/learn/fundamentals/scheduled-jobs
export async function expireLoyaltyPoints(container: MedusaContainer, asOf = new Date()): Promise<number> {
  try {
    let total = 0
    for (;;) {
      const expired = await loyalty(container).expireDue(asOf, 500)
      total += expired
      if (expired < 500) return total
    }
  } catch (error) {
    if (tablesMissing(error)) return 0
    throw error
  }
}

export default async function job(container: MedusaContainer) {
  await expireLoyaltyPoints(container)
}

export const config = {
  name: "expire-loyalty-points",
  schedule: "17 * * * *",
}
