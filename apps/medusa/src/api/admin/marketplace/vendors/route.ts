import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { body, invalid } from "../../../../b2b/http"
import { createVendor, HANDLE, marketplace } from "../../../../marketplace/vendors"

// GET /admin/marketplace/vendors: every vendor.
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  res.json({ vendors: await marketplace(req.scope).listVendors({}, { order: { created_at: "DESC" } }) })
}

// POST /admin/marketplace/vendors { handle, name, commission_rate_bps }.
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const input = body(req)
  const handle = typeof input.handle === "string" ? input.handle : ""
  const name = typeof input.name === "string" ? input.name.trim() : ""
  if (!HANDLE.test(handle)) throw invalid("handle is 1 to 64 lowercase letters, digits and hyphens.")
  if (!name || name.length > 160) throw invalid("name is 1 to 160 characters.")
  const vendor = await createVendor(req.scope, { handle, name, commission_rate_bps: input.commission_rate_bps as number })
  res.status(201).json({ vendor })
}
