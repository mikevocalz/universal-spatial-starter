import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { cancelDispatch } from "../../../../../delivery/dispatch"
import { staffView } from "../../../../../delivery/views"

// POST /admin/delivery-dispatches/:id/cancel — before the driver collects the order.
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  res.json({ dispatch: staffView(await cancelDispatch(req.scope, req.params.id!, { actorId: req.auth_context.actor_id })) })
}
