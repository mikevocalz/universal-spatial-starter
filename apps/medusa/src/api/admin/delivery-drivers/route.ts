import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { dispatches } from "../../../delivery/runtime"

// GET /admin/delivery-drivers, POST /admin/delivery-drivers { name, location_id? }.
// A display name only; no phone numbers or addresses are stored for drivers.
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ drivers: await dispatches(req.scope).listDeliveryDrivers({}, { order: { name: "ASC" } }) })
}

export async function POST(req: MedusaRequest<{ name?: unknown; location_id?: unknown }>, res: MedusaResponse) {
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : ""
  if (!name || name.length > 80) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Enter the driver's name (up to 80 characters).")
  const location = typeof req.body?.location_id === "string" ? req.body.location_id : null
  res.json({ driver: await dispatches(req.scope).createDeliveryDrivers({ name, location_id: location }) })
}
