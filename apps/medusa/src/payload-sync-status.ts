import type { MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"

import type { SyncAllReport } from "./payload-sync"

// The last full sync's outcome, for the Medusa Admin "Payload" settings page
// (Prompt 3, M3; M1 follow-up F1). It lives in the store's `metadata` under
// one key, so Medusa owns it and no new table or migration is needed. The
// Store Module's `listStores` and `updateStores` are the module service's
// generated methods (@medusajs/types dist/store/service.d.ts, IStoreModuleService).

export const SYNC_STATUS_KEY = "payload_sync"

export type SyncRunState = "running" | "succeeded" | "failed" | "not_configured" | "error"

export type SyncRun = {
  state: SyncRunState
  started_at: string
  finished_at: string | null
  /** Present once the run has finished and the module was configured. */
  report: SyncAllReport | null
  /** For `error`: why the run stopped before it produced a report. */
  error: string | null
}

/**
 * Runs `fn` while holding the status lock (Locking Module `execute`,
 * @medusajs/types dist/locking/index.d.ts), so a check-then-write on the
 * stored run cannot interleave with another one.
 */
export async function withSyncStatusLock<T>(container: MedusaContainer, fn: () => Promise<T>): Promise<T> {
  return container.resolve(Modules.LOCKING).execute("payload-sync-status", fn, { timeout: 10 })
}

/** Failures kept in the stored report; the server log has the full list. */
const MAX_STORED_FAILURES = 50

async function theStore(container: MedusaContainer) {
  const stores = await container.resolve(Modules.STORE).listStores({}, { select: ["id", "metadata"], take: 1 })
  return stores[0]
}

/** The last run, or null when no full sync has ever been started. */
export async function readSyncRun(container: MedusaContainer): Promise<SyncRun | null> {
  const store = await theStore(container)
  const value = store?.metadata?.[SYNC_STATUS_KEY]
  return value && typeof value === "object" ? (value as SyncRun) : null
}

/**
 * Writes the run into the store's metadata. The other metadata keys are read
 * and written back, so this never drops a key another feature set.
 */
export async function writeSyncRun(container: MedusaContainer, run: SyncRun): Promise<void> {
  const store = await theStore(container)
  if (!store) return
  const stored: SyncRun = run.report && run.report.failed.length > MAX_STORED_FAILURES
    ? { ...run, report: { ...run.report, failed: run.report.failed.slice(0, MAX_STORED_FAILURES) } }
    : run
  await container.resolve(Modules.STORE).updateStores(store.id, { metadata: { ...(store.metadata ?? {}), [SYNC_STATUS_KEY]: stored } })
}

/** The state a finished report stands for. */
export function stateOf(report: SyncAllReport | null): SyncRunState {
  if (report === null) return "not_configured"
  return report.failed.length > 0 ? "failed" : "succeeded"
}
