// GET /admin/notifications/health: whether each notification channel can
// send, whether capture and dispatch are on, and how many deliveries wait in
// the failure queue (staff only, Medusa admin authentication). It names
// variables, never their values. The Payload admin Health widget reads it.
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { notificationHealth } from "../../../../modules/business-notifications/health"
import { DELIVERY_TABLE } from "../../../../modules/business-notifications/outbox"
import { outboxConnection } from "../../../../modules/business-notifications/runtime"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { rows } = await outboxConnection(req.scope).raw(`select count(*)::int as failed from ${DELIVERY_TABLE} where status = 'failed'`)
  res.json({ ...notificationHealth(), failed: Number(rows[0]?.failed ?? 0) })
}
