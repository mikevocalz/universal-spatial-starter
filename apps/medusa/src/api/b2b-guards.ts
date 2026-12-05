// Keeps business pricing on one path. A customer belongs to a business
// account's customer group, or to the approval group, only through
// /admin/b2b/accounts (src/b2b/accounts.ts), which checks the account is
// approved. These guards refuse Medusa Admin's own membership routes, and
// deleting the group, for those groups:
//   POST /admin/customer-groups/:id/customers { add, remove }
//   POST /admin/customers/:id/customer-groups { add, remove }
//   DELETE /admin/customer-groups/:id
// (@medusajs/medusa dist/api/admin/customer-groups/[id]/customers/route.js,
// dist/api/admin/customers/[id]/customer-groups/route.js).
import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { businessGroupIds } from "../b2b/accounts"

const managed = () =>
  new MedusaError(
    MedusaError.Types.NOT_ALLOWED,
    "This customer group belongs to a business account. Change its buyers under Business accounts instead.",
  )

function listed(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : []
}

/** `from: "param"` checks the route's group id; `from: "body"` the group ids in `add` and `remove`. */
export function refuseBusinessGroupChange(from: "param" | "body") {
  return async (req: MedusaRequest, _res: MedusaResponse, next: MedusaNextFunction) => {
    try {
      const business = await businessGroupIds(req.scope)
      const body = (req.body ?? {}) as { add?: unknown; remove?: unknown }
      const touched = from === "param" ? [req.params.id ?? ""] : [...listed(body.add), ...listed(body.remove)]
      if (touched.some((id) => business.has(id))) return next(managed())
      return next()
    } catch (error) {
      return next(error)
    }
  }
}
