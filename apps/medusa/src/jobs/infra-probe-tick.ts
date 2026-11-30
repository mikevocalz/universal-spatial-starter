import type { MedusaContainer } from "@medusajs/framework/types"

import { infraProbeEnabled } from "../infra-probe/enabled"
import { record } from "../infra-probe/record"

// Test fixture (src/infra-probe/enabled.ts): a scheduled job the
// multi-process tests watch run on the worker every 3 seconds. With the probe
// off, the schedule is once a year and the handler does nothing.
export default async function infraProbeTick(container: MedusaContainer, context?: { scheduledFor?: Date }) {
  if (!infraProbeEnabled()) return
  await record(container, "tick", (context?.scheduledFor ?? new Date()).toISOString())
}

export const config = {
  name: "infra-probe-tick",
  schedule: infraProbeEnabled() ? { interval: 3000 } : "0 0 1 1 *",
}
