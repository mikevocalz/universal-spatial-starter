import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { currentVendor } from "../../../marketplace/http"

// GET /vendors/me: the vendor this token acts for.
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const vendor = await currentVendor(req)
  res.set("Cache-Control", "no-store")
  res.json({ vendor: { id: vendor.id, handle: vendor.handle, name: vendor.name, commission_rate_bps: vendor.commission_rate_bps } })
}
