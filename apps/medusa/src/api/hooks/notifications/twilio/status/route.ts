// POST /hooks/notifications/twilio/status: Twilio's message status callback
// (the StatusCallback each SMS is sent with, src/modules/business-notifications/providers.ts).
// Refused unless signed with this account's auth token over the configured
// public URL; with Twilio not configured it answers 503 and changes nothing.
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { readTwilioConfig, TWILIO_STATUS_PATH } from "../../../../../modules/business-notifications/providers"
import { outboxConnection } from "../../../../../modules/business-notifications/runtime"
import { validTwilioSignature } from "../../../../../modules/business-notifications/twilio-webhooks"
import { applyTwilioStatus } from "../../../../../modules/business-notifications/webhooks"
import { signatureHeader, twilioParams } from "../params"

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const config = readTwilioConfig()
  if (!config) {
    res.status(503).json({ message: "SMS is not configured." })
    return
  }
  const params = twilioParams(req)
  if (!validTwilioSignature(config.authToken, `${config.webhookBaseUrl}${TWILIO_STATUS_PATH}`, params, signatureHeader(req))) {
    res.status(403).json({ message: "Invalid signature." })
    return
  }
  const result = await applyTwilioStatus(outboxConnection(req.scope), params)
  res.status(200).json({ result })
}
