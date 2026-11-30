import type { MedusaContainer } from "@medusajs/framework/types"

import { runReconcile } from "../reconcile/run"

// Nightly drift report between Medusa and Payload (Prompt 3, M7). Reports
// only; it never deletes or rewrites anything. Scheduled job shape from
// Medusa's docs: https://docs.medusajs.com/learn/fundamentals/scheduled-jobs
// Jobs run in the worker process (MEDUSA_WORKER_MODE=worker or shared).
export default async function job(container: MedusaContainer) {
  await runReconcile(container)
}

export const config = {
  name: "reconcile-payload",
  // 03:17 server time: off the hour, after the night's catalog edits.
  schedule: "17 3 * * *",
}
