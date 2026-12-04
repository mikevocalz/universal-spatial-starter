import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { dispatches } from "../../../delivery/runtime"

// GET /admin/delivery-drivers, POST /admin/delivery-drivers { name, location_id?, max_open_jobs? }.
// A display name only; no phone numbers or addresses are stored for drivers.
// GET also says how many deliveries each driver carries now.
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service = dispatches(req.scope)
  const drivers = await service.listDeliveryDrivers({}, { order: { name: "ASC" } })
  res.json({ drivers: await Promise.all(drivers.map(async (d) => ({ ...d, open_jobs: await service.openJobs(d.id) }))) })
}

export async function POST(req: MedusaRequest<{ name?: unknown; location_id?: unknown; max_open_jobs?: unknown }>, res: MedusaResponse) {
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : ""
  if (!name || name.length > 80) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Enter the driver's name (up to 80 characters).")
  const location = typeof req.body?.location_id === "string" ? req.body.location_id : null
  const max = req.body?.max_open_jobs
  if (max !== undefined && !(typeof max === "number" && Number.isInteger(max) && max >= 1 && max <= 20)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "A driver can carry between 1 and 20 deliveries at once.")
  }
  const driver = await dispatches(req.scope).createDeliveryDrivers({ name, location_id: location, ...(typeof max === "number" ? { max_open_jobs: max } : {}) })
  res.json({ driver: { ...driver, open_jobs: 0 } })
}
