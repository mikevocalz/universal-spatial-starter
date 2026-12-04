import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { dispatches } from "../../../../delivery/runtime"
import { staffView } from "../../../../delivery/views"

// GET /admin/delivery-dispatches/:id — one dispatch, its full timeline (stale
// and duplicate events included) and the cancel fee disclosure.
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service = dispatches(req.scope)
  const dispatch = await service.dispatch(req.params.id!)
  if (!dispatch) throw new MedusaError(MedusaError.Types.NOT_FOUND, "That dispatch does not exist.")
  res.json({ dispatch: staffView(dispatch, await service.timeline(dispatch.id)) })
}
