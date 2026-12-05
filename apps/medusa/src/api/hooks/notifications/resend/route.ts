// Only callbacks signed by the Medusa Resend webhook can project a delivery result.
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { parseResendReceipt, resendWebhookSecret, storeResendReceipt } from "../../../../modules/business-notifications/resend-webhooks"
import { outboxConnection } from "../../../../modules/business-notifications/runtime"

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "no-store")
  const secret = resendWebhookSecret(process.env.RESEND_BUSINESS_WEBHOOK_SECRET)
  if (!secret) return void res.sendStatus(404)
  const raw = (req as MedusaRequest & { rawBody?: Buffer }).rawBody
  const result = parseResendReceipt(raw, req.headers, secret)
  if (result.kind === "invalid") return void res.sendStatus(401)
  if (result.kind === "ignored") return void res.sendStatus(204)
  try {
    await storeResendReceipt(outboxConnection(req.scope), result.receipt)
    res.sendStatus(204)
  } catch {
    // No raw payload or credentials are written to logs. A non-2xx asks Resend to retry.
    res.sendStatus(503)
  }
}
