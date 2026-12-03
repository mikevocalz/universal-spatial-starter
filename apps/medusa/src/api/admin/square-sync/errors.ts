import type { MedusaResponse } from "@medusajs/framework/http"

import { SquareSyncError } from "../../../modules/square-sync/engine"

const STATUS: Record<string, number> = {
  not_connected: 409,
  binding_taken: 409,
  location_taken: 409,
  duplicate_location: 400,
  invalid_version: 400,
}

/** Maps the engine's known refusals to 4xx; anything else is rethrown to Medusa's error handler. */
export function sendSyncError(res: MedusaResponse, error: unknown): void {
  if (error instanceof SquareSyncError) {
    res.status(STATUS[error.code] ?? 400).json({ code: error.code, message: error.message })
    return
  }
  throw error
}
