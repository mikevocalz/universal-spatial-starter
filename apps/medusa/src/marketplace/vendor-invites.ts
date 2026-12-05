import { createHash, randomBytes, timingSafeEqual } from "node:crypto"

import type { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError, Modules } from "@medusajs/framework/utils"

import type { VendorAdminRow } from "../modules/marketplace/service"
import { marketplace } from "./vendors"

// Vendor sign-in, invite-only, on Medusa's own emailpass provider (the same
// provider staff use; customers sign in through Better Auth instead).
//   1. Staff add a vendor person: POST /admin/marketplace/vendors/:id/admins
//      answers a one-time invite token, valid for INVITE_DAYS.
//   2. The person registers: POST /auth/vendor/emailpass/register
//      { email, password }, with the email staff used.
//   3. They redeem the invite with that registration token:
//      POST /vendor-invites/accept { invite_token }. This writes
//      app_metadata.vendor_id on their auth identity.
//   4. POST /auth/vendor/emailpass signs them in; Medusa puts
//      app_metadata.vendor_id in the token as actor_id
//      (@medusajs/medusa dist/api/auth/utils/validate-token.js).
// Registering alone grants nothing: without the invite, which only staff
// see, a registration token reaches no /vendors route.

export const INVITE_DAYS = 7

const hash = (token: string) => createHash("sha256").update(token, "utf8").digest("hex")

export function newInvite(now = new Date()) {
  const token = randomBytes(32).toString("base64url")
  return { token, hash: hash(token), expires_at: new Date(now.getTime() + INVITE_DAYS * 24 * 60 * 60_000) }
}

/** The fields of a vendor person that may leave the server. */
export const publicVendorAdmin = (row: VendorAdminRow) => ({
  id: row.id,
  vendor_id: row.vendor_id,
  email: row.email,
  signed_up: Boolean(row.auth_identity_id),
})

function sameHash(stored: string | null | undefined, token: string): boolean {
  if (!stored) return false
  const a = Buffer.from(stored, "hex")
  const b = Buffer.from(hash(token), "hex")
  return a.length === b.length && timingSafeEqual(a, b)
}

/**
 * Links the auth identity behind a registration token to the vendor person
 * whose email it registered and whose invite it holds. Every refusal reads
 * the same, so the route says nothing about which emails are vendors.
 */
export async function redeemInvite(container: MedusaContainer, authIdentityId: string, token: string): Promise<VendorAdminRow> {
  const refused = () => new MedusaError(MedusaError.Types.NOT_ALLOWED, "This invite is not valid. Ask the store for a new one.")
  const auth = container.resolve(Modules.AUTH)
  const identity = await auth.retrieveAuthIdentity(authIdentityId, { relations: ["provider_identities"] })
  if (identity.app_metadata?.vendor_id) throw refused()
  const emails = (identity.provider_identities ?? []).filter((p) => p.provider === "emailpass").map((p) => p.entity_id.toLowerCase())
  if (emails.length !== 1) throw refused()

  return container.resolve(Modules.LOCKING).execute(
    `vendor-invite:${emails[0]}`,
    async () => {
      const [person] = await marketplace(container).listVendorAdmins({ email: emails[0] })
      if (!person || person.auth_identity_id || !sameHash(person.invite_token_hash, token)) throw refused()
      if (!person.invite_expires_at || new Date(person.invite_expires_at).getTime() <= Date.now()) throw refused()
      await auth.updateAuthIdentities({ id: identity.id, app_metadata: { ...(identity.app_metadata ?? {}), vendor_id: person.id } })
      return marketplace(container).updateVendorAdmins({
        id: person.id,
        auth_identity_id: identity.id,
        invite_token_hash: null,
        invite_expires_at: null,
      })
    },
    { timeout: 10 },
  )
}
