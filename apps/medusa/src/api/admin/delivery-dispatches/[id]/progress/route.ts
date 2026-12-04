import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { recordDriverProgress } from "../../../../../delivery/own-driver"
import { staffView } from "../../../../../delivery/views"

// POST /admin/delivery-dispatches/:id/progress
//   { status: "picked_up" } or
//   { status: "delivered", proof: { recipient_name, delivered_at (ISO with offset), note? } }
export async function POST(req: AuthenticatedMedusaRequest<{ status?: unknown; proof?: unknown }>, res: MedusaResponse) {
  const status = req.body?.status
  if (status !== "picked_up" && status !== "delivered") throw new MedusaError(MedusaError.Types.INVALID_DATA, 'status must be "picked_up" or "delivered".')
  const { dispatch, outcome } = await recordDriverProgress(req.scope, req.params.id!, { status, proof: req.body?.proof, actorId: req.auth_context.actor_id })
  res.json({ dispatch: staffView(dispatch), outcome })
}
