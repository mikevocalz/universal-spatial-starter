import type { MedusaContainer } from "@medusajs/framework/types"

import { dispatchDueNotifications, dispatchEnabled } from "../modules/business-notifications/dispatcher"
import { redactText } from "../modules/business-notifications/redact"
import { dispatchDepsFor } from "../modules/business-notifications/runtime"

// The transactional notification worker (src/modules/business-notifications/
// dispatcher.ts). Off unless BUSINESS_NOTIFICATION_DISPATCH_ENABLED=true;
// every instance may run it at once, because deliveries are claimed with
// leases. Scheduled job shape: https://docs.medusajs.com/learn/fundamentals/scheduled-jobs
async function drain(container: MedusaContainer): Promise<void> {
  const deps = dispatchDepsFor(container)
  // Drain what is due, in batches, for at most ~45 s of this minute.
  const deadline = Date.now() + 45_000
  while (Date.now() < deadline) {
    const summary = await dispatchDueNotifications(deps, 25)
    if (summary.claimed < 25) break
  }
}

let draining: Promise<void> | undefined

export default async function job(container: MedusaContainer) {
  if (!dispatchEnabled(process.env)) return
  // Scheduled jobs run on the workflow engine's queue, whose batches also
  // carry workflow retries and timeouts (src/modules/workflow-engine-postgres).
  // The drain runs beside that queue, so a slow provider never holds it up;
  // one drain per process at a time, and leases keep processes apart.
  draining ??= drain(container)
    .catch((error: unknown) => container.resolve("logger").warn(redactText(`business-notifications: dispatch run failed: ${(error as Error).message}`)))
    .finally(() => {
      draining = undefined
    })
}

export const config = {
  name: "dispatch-business-notifications",
  schedule: "* * * * *",
}
