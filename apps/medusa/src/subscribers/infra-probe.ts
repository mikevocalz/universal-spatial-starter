import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"

import { infraProbeEnabled } from "../infra-probe/enabled"
import { count, record } from "../infra-probe/record"

type Data = { ref: string; sleepMs?: number }

// Test fixture (src/infra-probe/enabled.ts). With the probe off it returns at once.
// - infra-probe.recorded: writes a row.
// - infra-probe.slow: writes "started", sleeps on the first delivery only, then
//   writes the row (for kill tests: the redelivery after a crash finishes).
// - infra-probe.failing: writes an attempt row and throws (for retry tests).
export default async function infraProbe({ event, container }: SubscriberArgs<Data>) {
  if (!infraProbeEnabled()) return
  const { ref, sleepMs = 0 } = event.data
  if (event.name === "infra-probe.failing") {
    await record(container, "event-failing-attempt", ref)
    throw new Error("infra probe: this subscriber always fails")
  }
  if (event.name === "infra-probe.slow") {
    await record(container, "event-slow-started", ref)
    if ((await count(container, "event-slow-started", ref)) === 1) await new Promise((resolve) => setTimeout(resolve, sleepMs))
  }
  await record(container, "event", ref)
}

export const config: SubscriberConfig = {
  event: ["infra-probe.recorded", "infra-probe.slow", "infra-probe.failing"],
  context: { subscriberId: "infra-probe" },
}
