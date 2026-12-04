import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { receiveEvent } from "../../../modules/square-sync/engine"
import { parseSquareWebhook } from "../../../modules/square-sync/events"
import { verifySquareSignature } from "../../../modules/square-sync/signature"
import { squareSyncDb, squareSyncWebhookConfig } from "../../../square-sync"

const MAX_BYTES = 1024 * 1024

/**
 * POST /hooks/square-sync: Square's signed webhook for the POS sync. The
 * event is only stored here (durable inbox, one row per event id) and
 * acknowledged; the process-square-sync job applies it. A repeat delivery is
 * acknowledged and counted, never applied twice. Closed (404) until both
 * SQUARE_SYNC_WEBHOOK_* settings exist; the body parser keeps the raw bytes
 * (src/api/middlewares.ts) because the signature covers them exactly.
 */
export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  res.setHeader("Cache-Control", "no-store")
  let config
  try {
    config = squareSyncWebhookConfig()
  } catch {
    return void res.sendStatus(503)
  }
  if (!config) return void res.sendStatus(404)
  const raw = (req as MedusaRequest & { rawBody?: Buffer }).rawBody
  if (!raw || raw.byteLength > MAX_BYTES) return void res.sendStatus(raw ? 413 : 400)
  const signature = req.headers["x-square-hmacsha256-signature"]
  if (!verifySquareSignature(typeof signature === "string" ? signature : null, raw, config.notificationUrl, config.signatureKey)) {
    return void res.sendStatus(401)
  }
  const envelope = parseSquareWebhook(raw.toString("utf8"))
  if (!envelope) return void res.sendStatus(400)
  try {
    const stored = await receiveEvent(squareSyncDb(req.scope), envelope)
    res.status(200).json({ received: true, duplicate: stored.duplicate })
  } catch {
    // Not stored, so not acknowledged: Square retries. No body or SQL error is logged.
    res.sendStatus(503)
  }
}
