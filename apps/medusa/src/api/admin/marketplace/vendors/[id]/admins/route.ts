import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { body, invalid } from "../../../../../../b2b/http"
import { addVendorAdmin } from "../../../../../../marketplace/vendors"

// POST /admin/marketplace/vendors/:id/admins { email }: a person who works for
// the vendor. Signing them in (a token with actor_type "vendor") is not wired
// yet; see docs/evidence/MEDUSA-COMPLETE-B2B-MARKETPLACE/EVIDENCE.md.
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const email = typeof body(req).email === "string" ? (body(req).email as string).trim().toLowerCase() : ""
  if (!/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(email)) throw invalid("email is an email address.")
  res.status(201).json({ vendor_admin: await addVendorAdmin(req.scope, req.params.id!, email) })
}
