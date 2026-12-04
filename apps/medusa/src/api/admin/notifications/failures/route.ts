// GET /admin/notifications/failures: the transactional notification failure
// queue (staff only, Medusa admin authentication). Rows carry ids, the
// channel, a reason code and a redacted error; never a recipient.
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { listFailedDeliveries } from "../../../../modules/business-notifications/dispatcher"
import { outboxConnection } from "../../../../modules/business-notifications/runtime"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const limit = Number(req.query.limit ?? 50)
  res.json({ failures: await listFailedDeliveries(outboxConnection(req.scope), Number.isInteger(limit) ? limit : 50) })
}
