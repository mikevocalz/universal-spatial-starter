import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { retryDispatch } from "../../../../../delivery/dispatch"
import { staffView } from "../../../../../delivery/views"

// POST /admin/delivery-dispatches/:id/retry — creates the Medusa fulfillment that failed when the order was placed.
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  res.json({ dispatch: staffView(await retryDispatch(req.scope, req.params.id!)) })
}
