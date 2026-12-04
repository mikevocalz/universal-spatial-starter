// POST /admin/notifications/failures/:id/retry: puts one failed delivery
// back in the queue. Consent and STOP are checked again when it is sent.
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { requeueFailedDelivery } from "../../../../../../modules/business-notifications/dispatcher"
import { outboxConnection } from "../../../../../../modules/business-notifications/runtime"

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const id = req.params.id
  if (!(await requeueFailedDelivery(outboxConnection(req.scope), String(id)))) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "No failed delivery with that id.")
  }
  res.json({ id, status: "pending" })
}
