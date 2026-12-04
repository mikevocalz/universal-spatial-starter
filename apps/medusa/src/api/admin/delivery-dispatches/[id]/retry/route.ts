import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { retryDispatch } from "../../../../../delivery/dispatch"
import { staffView } from "../../../../../delivery/views"

// POST /admin/delivery-dispatches/:id/retry — recovery; see retryDispatch for what each state allows.
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  res.json({ dispatch: staffView(await retryDispatch(req.scope, req.params.id!)) })
}
