import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { body, invalid } from "../../../b2b/http"
import { publicVendorAdmin, redeemInvite } from "../../../marketplace/vendor-invites"

// POST /vendor-invites/accept { invite_token }, with the token from
// POST /auth/vendor/emailpass/register. Links that sign-up to the invited
// vendor person; sign in again afterwards to get a vendor token.
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const authIdentityId = req.auth_context?.auth_identity_id
  if (!authIdentityId || req.auth_context.actor_type !== "vendor") throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Sign up first.")
  const token = body(req).invite_token
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{20,128}$/.test(token)) throw invalid("invite_token is the code from your invite.")
  const person = await redeemInvite(req.scope, authIdentityId, token)
  res.set("Cache-Control", "no-store")
  res.json({ vendor_admin: publicVendorAdmin(person) })
}
