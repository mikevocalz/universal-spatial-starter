// The Better Auth token to Medusa customer session exchange (prompt 3 M2).
//
// 1. Medusa's Auth module runs the better-auth provider, which verifies the
//    token against the JWKS and resolves the auth identity for its `sub`.
// 2. The identity's customer is resolved, or created with
//    createCustomerAccountWorkflow, which also writes
//    app_metadata.customer_id (@medusajs/core-flows
//    dist/customer/workflows/create-customer-account.js;
//    https://docs.medusajs.com/resources/commerce-modules/auth/auth-identity-and-actor-types).
// 3. Email and name from the token overwrite the customer's when they differ
//    (updateCustomersWorkflow), so Better Auth stays the owner of both.
// 4. A Medusa JWT is signed the way Medusa's own auth route signs one
//    (@medusajs/medusa dist/api/auth/utils/generate-jwt-token.js,
//    generateJwtTokenForAuthIdentity), except that it expires when the Better
//    Auth token does. A signed-out or expired Better Auth session therefore
//    leaves the client at most that long, and no way to renew.
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, generateJwtToken, MedusaError, Modules } from "@medusajs/framework/utils"
import { createCustomerAccountWorkflow, updateCustomersWorkflow } from "@medusajs/medusa/core-flows"

import { BETTER_AUTH_PROVIDER } from "../modules/better-auth/service"

/** Better Auth's jwt plugin lifetime (packages/payload/src/auth/options.ts, `expirationTime: '15m'`). */
const MAX_SESSION_SECONDS = 15 * 60

/** The customer metadata key that names the Better Auth user (prompt 3 M2). */
export const BETTER_AUTH_USER_KEY = "better_auth_user_id"

export type CustomerSession = {
  token: string
  customer_id: string
  /** When the Medusa token stops working: the Better Auth token's own expiry. */
  expires_at: string
}

type Claims = { sub: string; email: string; name?: string; exp: number }

/** The payload of a token the provider has already verified. */
function readVerifiedClaims(token: string): Claims {
  const part = token.split(".")[1] ?? ""
  const claims = JSON.parse(Buffer.from(part, "base64url").toString("utf8")) as Record<string, unknown>
  return {
    sub: String(claims.sub),
    email: String(claims.email).toLowerCase(),
    name: typeof claims.name === "string" && claims.name.trim() ? claims.name.trim().slice(0, 120) : undefined,
    exp: Number(claims.exp),
  }
}

/** "Ada Lovelace" to first and last name; one word is a first name only. */
export function splitName(name: string | undefined): { first_name: string | null; last_name: string | null } {
  if (!name) return { first_name: null, last_name: null }
  const at = name.indexOf(" ")
  return at === -1 ? { first_name: name, last_name: null } : { first_name: name.slice(0, at), last_name: name.slice(at + 1).trim() || null }
}

const unauthorized = () => new MedusaError(MedusaError.Types.UNAUTHORIZED, "Authentication failed")

/** The identity's customer, created on first sign-in and brought up to date with the token on every later one. */
async function resolveCustomer(scope: MedusaContainer, authIdentityId: string, claims: Claims): Promise<string> {
  const names = splitName(claims.name)
  // Read again inside the lock: another sign-in may have just linked it.
  const identity = await scope.resolve(Modules.AUTH).retrieveAuthIdentity(authIdentityId)
  const linked = identity.app_metadata?.customer_id
  if (typeof linked !== "string") {
    try {
      const { result } = await createCustomerAccountWorkflow(scope).run({
        input: {
          authIdentityId,
          customerData: { email: claims.email, ...names, metadata: { [BETTER_AUTH_USER_KEY]: claims.sub } },
        },
      })
      return result.id
    } catch (error) {
      // For example, a customer account with this email made some other way.
      const message = error instanceof Error ? error.message : JSON.stringify(error)
      scope.resolve(ContainerRegistrationKeys.LOGGER).warn(`better-auth: no customer for identity ${authIdentityId}: ${message}`)
      throw new MedusaError(MedusaError.Types.CONFLICT, "This account cannot be linked to a store customer.")
    }
  }

  const customer = await scope.resolve(Modules.CUSTOMER).retrieveCustomer(linked)
  const stale =
    customer.email !== claims.email ||
    customer.first_name !== names.first_name ||
    customer.last_name !== names.last_name ||
    customer.metadata?.[BETTER_AUTH_USER_KEY] !== claims.sub
  if (stale) {
    try {
      await updateCustomersWorkflow(scope).run({
        input: {
          selector: { id: linked },
          update: { email: claims.email, ...names, metadata: { ...(customer.metadata ?? {}), [BETTER_AUTH_USER_KEY]: claims.sub } },
        },
      })
    } catch (error) {
      // The new email already belongs to another customer account.
      const message = error instanceof Error ? error.message : JSON.stringify(error)
      scope.resolve(ContainerRegistrationKeys.LOGGER).warn(`better-auth: could not update customer ${linked}: ${message}`)
      throw new MedusaError(MedusaError.Types.CONFLICT, "This account cannot be linked to a store customer.")
    }
  }
  return linked
}

export async function exchangeBetterAuthToken(scope: MedusaContainer, token: unknown, request: { url: string; headers: Record<string, unknown>; protocol: string }): Promise<CustomerSession> {
  if (typeof token !== "string") throw unauthorized()
  const auth = scope.resolve(Modules.AUTH)
  const { success, authIdentity } = await auth.authenticate(BETTER_AUTH_PROVIDER, {
    url: request.url,
    headers: request.headers as Record<string, string>,
    query: {},
    body: { token },
    protocol: request.protocol,
  })
  if (!success || !authIdentity) throw unauthorized()

  const claims = readVerifiedClaims(token)
  // One customer per Better Auth user, even when web and phone sign in for
  // the first time at the same moment: resolution runs under a lock on the
  // auth identity (Locking module, @medusajs/types dist/locking/index.d.ts,
  // execute), on whichever locking provider medusa-config.ts registers.
  const customerId = await scope
    .resolve(Modules.LOCKING)
    .execute(`better-auth-customer:${authIdentity.id}`, () => resolveCustomer(scope, authIdentity.id, claims), { timeout: 10 })

  const now = Math.floor(Date.now() / 1000)
  // Never longer than Better Auth issues, even if its exp were misconfigured.
  const expiresIn = Math.min(claims.exp - now, MAX_SESSION_SECONDS)
  if (!Number.isFinite(expiresIn) || expiresIn <= 0) throw unauthorized()

  const { http } = scope.resolve(ContainerRegistrationKeys.CONFIG_MODULE).projectConfig
  const medusaToken = generateJwtToken(
    {
      actor_id: customerId,
      actor_type: "customer",
      auth_identity_id: authIdentity.id,
      auth_provider: BETTER_AUTH_PROVIDER,
      mfa_enabled: false,
      mfa_challenge_completed_at: null,
      app_metadata: { ...(authIdentity.app_metadata ?? {}), customer_id: customerId },
      user_metadata: {},
    },
    // A number is seconds (jsonwebtoken), and it overrides jwtOptions.expiresIn.
    { secret: http.jwtSecret, expiresIn, jwtOptions: http.jwtOptions },
  )
  return { token: medusaToken, customer_id: customerId, expires_at: new Date((now + expiresIn) * 1000).toISOString() }
}
