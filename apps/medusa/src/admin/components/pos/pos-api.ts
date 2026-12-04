// Wiring for Commerce > Point of Sale (routes/point-of-sale/page.tsx). The
// POS routes are called through the shared client in packages/commerce, sent
// with the dashboard's own session cookie to the same origin the admin SDK
// uses (lib/sdk.ts). apps/medusa has no @acme/commerce dependency, so the
// shared core is imported by relative path, as components/square/sync-api.ts
// does for the contract.
import { createSquarePosClient, SquarePosRequestError, type SquarePosClient } from "../../../../../../packages/commerce/square-pos/client"
import { syncApi, type SyncLocation } from "../square/sync-api"
import { adminAuthHeaders } from "../../lib/sdk"

export type { SquarePosClient }
export { SquarePosRequestError }

/** One client per page. Same base as lib/sdk.ts: VITE_BACKEND_URL, else the dashboard's own origin. */
export function createPosClient(): SquarePosClient {
  return createSquarePosClient({ baseUrl: import.meta.env.VITE_BACKEND_URL || "/", credentials: "include", headers: adminAuthHeaders })
}

/** A fresh idempotency key: 32 hex characters, inside the contract's 8 to 64 of [A-Za-z0-9_-]. */
export const newKey = (): string => crypto.randomUUID().replace(/-/g, "")

/** A load the page shows: not started, in flight, answered, or failed with the client's error. */
export type Remote<T> =
  | { status: "idle" }
  | { status: "loading"; previous: T | null }
  | { status: "ready"; data: T }
  | { status: "failed"; error: SquarePosRequestError; previous: T | null }

export const dataOf = <T>(remote: Remote<T>): T | null =>
  remote.status === "ready" ? remote.data : remote.status === "idle" ? null : remote.previous

export function asRequestError(error: unknown): SquarePosRequestError {
  if (error instanceof SquarePosRequestError) return error
  // The admin SDK's FetchError carries the HTTP status; a TypeError is a request that never left.
  const status = typeof error === "object" && error !== null && "status" in error && typeof error.status === "number" ? error.status : 0
  const message = error instanceof Error ? error.message : "The request failed."
  if (status === 0) return new SquarePosRequestError(error instanceof TypeError || navigator.onLine === false ? "network" : "unknown", 0, message)
  if (status === 401) return new SquarePosRequestError("unauthorized", status, message)
  if (status === 403) return new SquarePosRequestError("forbidden", status, message)
  if (status === 404) return new SquarePosRequestError("not_found", status, message)
  return new SquarePosRequestError("unknown", status, message)
}

/**
 * The POS contract has no list-locations route. The Square locations this
 * business mapped come from the sync overview (GET /admin/square-sync), one
 * per `square_location_id`, with the binding they belong to.
 */
export async function loadPosLocations(): Promise<SyncLocation[]> {
  const overview = await syncApi.overview()
  const seen = new Set<string>()
  return overview.locations.filter((location) => {
    if (seen.has(location.square_location_id)) return false
    seen.add(location.square_location_id)
    return true
  })
}
