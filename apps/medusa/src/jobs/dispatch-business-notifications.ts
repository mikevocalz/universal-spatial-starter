import type { MedusaContainer } from "@medusajs/framework/types"

import { dispatchDueNotifications, dispatchEnabled } from "../modules/business-notifications/dispatcher"
import { redactText } from "../modules/business-notifications/redact"
import { reconcileResendReceipts, resendWebhookSecret } from "../modules/business-notifications/resend-webhooks"
import { dispatchDepsFor } from "../modules/business-notifications/runtime"

// The transactional notification worker (src/modules/business-notifications/
// dispatcher.ts). Off unless BUSINESS_NOTIFICATION_DISPATCH_ENABLED=true;
// every instance may run it at once, because deliveries are claimed with
// leases. Scheduled job shape: https://docs.medusajs.com/learn/fundamentals/scheduled-jobs
async function drain(container: MedusaContainer): Promise<void> {
  const deps = dispatchDepsFor(container)
  if (resendWebhookSecret(process.env.RESEND_BUSINESS_WEBHOOK_SECRET)) {
    try {
      await reconcileResendReceipts(deps.db)
    } catch {
      deps.logger?.warn("business-notifications: could not reconcile Resend delivery receipts")
    }
  }
  if (!dispatchEnabled(process.env)) return
  // Drain what is due, in batches, for at most ~45 s of this minute.
  const deadline = Date.now() + 45_000
  while (Date.now() < deadline) {
    const summary = await dispatchDueNotifications(deps, 25)
    if (summary.claimed < 25) break
  }
}

let draining: Promise<void> | undefined

export default async function job(container: MedusaContainer) {
  if (!dispatchEnabled(process.env) && !resendWebhookSecret(process.env.RESEND_BUSINESS_WEBHOOK_SECRET)) return
  // Every scheduled job shares one pg-boss queue whose batches run one at a
  // time (src/modules/workflow-engine-postgres/storage.ts). The drain runs
  // beside that queue, so a slow provider never delays the other jobs; one
  // drain per process at a time, and leases keep processes apart.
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
