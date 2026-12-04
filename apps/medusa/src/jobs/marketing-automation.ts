import type { MedusaContainer } from "@medusajs/framework/types"

import { detectAbandonedCarts, dispatchMarketingSends } from "../marketing/sends"

// Every 15 minutes: records reminders for newly abandoned carts of opted-in
// customers, then hands due sends to the messaging port. With no port
// registered (src/marketing/ports.ts) sends stay pending: nothing is sent.
export async function runMarketingAutomation(container: MedusaContainer, now = new Date()) {
  const detected = await detectAbandonedCarts(container, now)
  const dispatched = await dispatchMarketingSends(container, now)
  return { detected, ...dispatched }
}

export default async function job(container: MedusaContainer) {
  await runMarketingAutomation(container)
}

export const config = {
  name: "marketing-automation",
  schedule: "*/15 * * * *",
}
