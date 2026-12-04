import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { cancelDispatch } from "../../../../../delivery/dispatch"
import { staffView } from "../../../../../delivery/views"

// POST /admin/delivery-dispatches/:id/cancel { acknowledged_fee_minor? }
// GET the dispatch first: its `cancel` block says whether a courier fee may
// apply. When it does, send that exact fee_minor back to confirm it.
export async function POST(req: AuthenticatedMedusaRequest<{ acknowledged_fee_minor?: unknown }>, res: MedusaResponse) {
  const ack = req.body?.acknowledged_fee_minor
  if (ack !== undefined && !(typeof ack === "number" && Number.isSafeInteger(ack) && ack >= 0)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "acknowledged_fee_minor must be a whole number of minor units.")
  }
  const dispatch = await cancelDispatch(req.scope, req.params.id!, { acknowledgedFeeMinor: ack as number | undefined, actorId: req.auth_context.actor_id })
  res.json({ dispatch: staffView(dispatch) })
}
