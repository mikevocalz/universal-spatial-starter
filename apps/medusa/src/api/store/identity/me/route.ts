// GET /store/identity/me: which Better Auth user this Medusa customer token
// belongs to. Payload calls it to link the customer id to its user
// (packages/payload/src/commerce/link.ts). The Better Auth id comes from the
// auth identity's entity_id, which only the provider writes, never from
// customer metadata, which a customer can edit through /store/customers/me.
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError, Modules } from "@medusajs/framework/utils"

import { BETTER_AUTH_PROVIDER } from "../../../../modules/better-auth/service"

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const identity = await req.scope
    .resolve(Modules.AUTH)
    .retrieveAuthIdentity(req.auth_context.auth_identity_id, { relations: ["provider_identities"] })
  const provider = identity.provider_identities?.find((p) => p.provider === BETTER_AUTH_PROVIDER)
  if (!provider || identity.app_metadata?.customer_id !== req.auth_context.actor_id) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Authentication failed")
  }
  res.set("Cache-Control", "no-store")
  res.json({ customer_id: req.auth_context.actor_id, better_auth_user_id: provider.entity_id })
}
