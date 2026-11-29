import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { PAYLOAD_SYNC_ALL_EVENT, payloadConfigured, syncAllProductsToPayload } from "../payload-sync"
import { readSyncRun, stateOf, withSyncStatusLock, writeSyncRun } from "../payload-sync-status"

// Runs the full sync the admin route asks for (guide step 7b), off the
// request, and records the outcome for the settings page (M3). A run that
// throws is recorded as `error`, so the page never shows "running" forever
// after a crash it could see.
export default async function payloadSyncAll({ container }: SubscriberArgs<Record<string, never>>) {
  const started_at = (await readSyncRun(container))?.started_at ?? new Date().toISOString()
  try {
    const report = payloadConfigured(container) ? await syncAllProductsToPayload(container) : null
    await withSyncStatusLock(container, () => writeSyncRun(container, { state: stateOf(report), started_at, finished_at: new Date().toISOString(), report, error: null }))
  } catch (error) {
    container.resolve(ContainerRegistrationKeys.LOGGER).error(`payload-sync: the full sync stopped: ${(error as Error).message}`)
    await withSyncStatusLock(container, () => writeSyncRun(container, { state: "error", started_at, finished_at: new Date().toISOString(), report: null, error: (error as Error).message }))
  }
}

export const config: SubscriberConfig = {
  event: PAYLOAD_SYNC_ALL_EVENT,
  context: { subscriberId: "payload-sync-all" },
}
