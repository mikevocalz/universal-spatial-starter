import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { dispatches } from "../../../../delivery/runtime"

// POST /admin/delivery-drivers/:id { active?, max_open_jobs? } — take a driver
// off the rota or change how many deliveries they carry at once. Deliveries
// already assigned to them stay assigned.
export async function POST(req: MedusaRequest<{ active?: unknown; max_open_jobs?: unknown }>, res: MedusaResponse) {
  const service = dispatches(req.scope)
  const driver = await service.driver(req.params.id!)
  if (!driver) throw new MedusaError(MedusaError.Types.NOT_FOUND, "That driver does not exist.")
  const { active, max_open_jobs: max } = req.body ?? {}
  if (active !== undefined && typeof active !== "boolean") throw new MedusaError(MedusaError.Types.INVALID_DATA, "active must be true or false.")
  if (max !== undefined && !(typeof max === "number" && Number.isInteger(max) && max >= 1 && max <= 20)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "A driver can carry between 1 and 20 deliveries at once.")
  }
  const updated = await service.updateDeliveryDrivers({
    id: driver.id,
    ...(typeof active === "boolean" ? { active } : {}),
    ...(typeof max === "number" ? { max_open_jobs: max } : {}),
  })
  res.json({ driver: { ...updated, open_jobs: await service.openJobs(driver.id) } })
}
