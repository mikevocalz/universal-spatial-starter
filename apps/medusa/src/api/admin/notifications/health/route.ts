// GET /admin/notifications/health: whether each notification channel can
// send, whether capture and dispatch are on, whether a signed email receipt was
// recorded for a known delivery, and how many deliveries wait in
// the failure queue (staff only, Medusa admin authentication). It names
// variables, never their values. The Payload admin Health widget reads it.
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { notificationHealth } from "../../../../modules/business-notifications/health"
import { DELIVERY_TABLE } from "../../../../modules/business-notifications/outbox"
import { resendReceiptEvidence } from "../../../../modules/business-notifications/receipt-evidence"
import { resendWebhookSecret } from "../../../../modules/business-notifications/resend-webhooks"
import { outboxConnection } from "../../../../modules/business-notifications/runtime"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const db = outboxConnection(req.scope)
  const { rows } = await db.raw(`select count(*)::int as failed from ${DELIVERY_TABLE} where status = 'failed'`)
  const resendReceipts = await resendReceiptEvidence(db, resendWebhookSecret(process.env.RESEND_BUSINESS_WEBHOOK_SECRET) !== null)
  res.setHeader("Cache-Control", "private, no-store")
  res.json({ ...notificationHealth(), failed: Number(rows[0]?.failed ?? 0), resendReceipts })
}
