import type { MedusaContainer } from "@medusajs/framework/types"

import { dispatchDueNotifications, dispatchEnabled } from "../modules/business-notifications/dispatcher"
import { dispatchDepsFor } from "../modules/business-notifications/runtime"

// The transactional notification worker (src/modules/business-notifications/
// dispatcher.ts). Off unless BUSINESS_NOTIFICATION_DISPATCH_ENABLED=true;
// every instance may run it at once, because deliveries are claimed with
// leases. Scheduled job shape: https://docs.medusajs.com/learn/fundamentals/scheduled-jobs
export default async function job(container: MedusaContainer) {
  if (!dispatchEnabled(process.env)) return
  const deps = dispatchDepsFor(container)
  // Drain what is due, in batches, for at most ~45 s of this minute.
  const deadline = Date.now() + 45_000
  while (Date.now() < deadline) {
    const summary = await dispatchDueNotifications(deps, 25)
    if (summary.claimed < 25) break
  }
}

export const config = {
  name: "dispatch-business-notifications",
  schedule: "* * * * *",
}
