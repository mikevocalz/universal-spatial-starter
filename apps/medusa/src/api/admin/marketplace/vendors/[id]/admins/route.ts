import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { body, invalid } from "../../../../../../b2b/http"
import { publicVendorAdmin } from "../../../../../../marketplace/vendor-invites"
import { addVendorAdmin } from "../../../../../../marketplace/vendors"

// POST /admin/marketplace/vendors/:id/admins { email }: a person who works for
// the vendor. The answer carries their one-time invite token, shown only
// here; src/marketplace/vendor-invites.ts says how they sign up with it.
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const email = typeof body(req).email === "string" ? (body(req).email as string).trim().toLowerCase() : ""
  if (!/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(email)) throw invalid("email is an email address.")
  const added = await addVendorAdmin(req.scope, req.params.id!, email)
  res.set("Cache-Control", "no-store")
  res.status(201).json({
    vendor_admin: publicVendorAdmin(added.vendor_admin),
    invite_token: added.invite_token,
    invite_expires_at: added.invite_expires_at,
  })
}
