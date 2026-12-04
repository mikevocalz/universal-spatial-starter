// POST /hooks/notifications/twilio/inbound: messages customers send to the
// business number. STOP-family keywords stop SMS to that number until a
// START-family keyword; anything else is ignored (and never stored). Signed
// requests only; 503 while Twilio is not configured.
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { readTwilioConfig, TWILIO_INBOUND_PATH } from "../../../../../modules/business-notifications/providers"
import { outboxConnection } from "../../../../../modules/business-notifications/runtime"
import { validTwilioSignature } from "../../../../../modules/business-notifications/twilio-webhooks"
import { applyTwilioInbound } from "../../../../../modules/business-notifications/webhooks"
import { signatureHeader, twilioParams } from "../params"

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const config = readTwilioConfig()
  if (!config) {
    res.status(503).json({ message: "SMS is not configured." })
    return
  }
  const params = twilioParams(req)
  if (!validTwilioSignature(config.authToken, `${config.webhookBaseUrl}${TWILIO_INBOUND_PATH}`, params, signatureHeader(req))) {
    res.status(403).json({ message: "Invalid signature." })
    return
  }
  await applyTwilioInbound(outboxConnection(req.scope), params)
  // An empty TwiML answer: Twilio's own opt-out handling sends the reply.
  res.status(200).set("Content-Type", "text/xml").send('<?xml version="1.0" encoding="UTF-8"?><Response></Response>')
}
