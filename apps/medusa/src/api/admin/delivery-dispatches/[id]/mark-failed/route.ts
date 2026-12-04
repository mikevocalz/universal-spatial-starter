import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { markDispatchFailed } from "../../../../../delivery/dispatch"
import { staffView } from "../../../../../delivery/views"

// POST /admin/delivery-dispatches/:id/mark-failed — after staff checked the
// provider's dashboard and found no delivery for an unconfirmed dispatch.
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  res.json({ dispatch: staffView(await markDispatchFailed(req.scope, req.params.id!)) })
}
