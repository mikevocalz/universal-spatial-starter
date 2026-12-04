import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { assignDriver } from "../../../../../delivery/own-driver"
import { staffView } from "../../../../../delivery/views"

// POST /admin/delivery-dispatches/:id/assign { driver_id } — own-driver deliveries only.
export async function POST(req: MedusaRequest<{ driver_id?: unknown }>, res: MedusaResponse) {
  const driverId = req.body?.driver_id
  if (typeof driverId !== "string" || !driverId) throw new MedusaError(MedusaError.Types.INVALID_DATA, "driver_id is required.")
  res.json({ dispatch: staffView(await assignDriver(req.scope, req.params.id!, driverId)) })
}
