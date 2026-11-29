// Guards that keep customer identity on one path (prompt 3 M2, law 6): a
// customer's Medusa session starts only at POST /store/identity/session and
// lasts only as long as the Better Auth token it came from.
import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { BETTER_AUTH_USER_KEY } from "../identity/session"
import { BETTER_AUTH_PROVIDER } from "../modules/better-auth/service"

const refused = () => new MedusaError(MedusaError.Types.UNAUTHORIZED, "Authentication failed")

/**
 * The claims of a bearer token, read without checking its signature. Used
 * only to refuse: a forged token that claims to be staff gets past this and
 * is then rejected by Medusa's own authenticate middleware, which verifies.
 */
export function unverifiedBearerClaims(req: MedusaRequest): Record<string, unknown> | undefined {
  const header = req.headers.authorization
  const match = typeof header === "string" ? /^bearer\s+(\S+)$/i.exec(header) : null
  const payload = match?.[1]?.split(".")[1]
  if (!payload) return undefined
  try {
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"))
    return claims && typeof claims === "object" ? (claims as Record<string, unknown>) : undefined
  } catch {
    return undefined
  }
}

/**
 * Closes Medusa's generic /auth/:actor_type/better-auth routes. They would
 * mint a token with the global jwtExpiresIn (@medusajs/medusa
 * dist/api/auth/[actor_type]/[auth_provider]/route.js), outliving the Better
 * Auth session, and they never create the customer.
 */
export function closeGenericProviderRoute() {
  return (req: MedusaRequest, _res: MedusaResponse, next: MedusaNextFunction) => {
    // Express matches the raw path but decodes params, so
    // /auth/customer/%62etter-auth reaches this matcher only as a param.
    // The provider also refuses any call that comes through that route.
    const provider = (req.params as Record<string, unknown> | undefined)?.auth_provider
    if (provider === undefined || String(provider).toLowerCase() === BETTER_AUTH_PROVIDER) return next(refused())
    next()
  }
}

/**
 * POST /auth/session (a cookie session from a token) and POST
 * /auth/token/refresh (a new token from an old one) both outlive the Better
 * Auth token (@medusajs/medusa dist/api/auth/session/route.js and
 * dist/api/auth/token/refresh/route.js). Customers renew by exchanging a fresh
 * Better Auth token instead. Staff (`user`) keep both, for Medusa Admin.
 */
export function refuseCustomerTokenRenewal() {
  return (req: MedusaRequest, _res: MedusaResponse, next: MedusaNextFunction) => {
    const context = (req as MedusaRequest & { auth_context?: { actor_type?: string } }).auth_context
    const claims = unverifiedBearerClaims(req)
    if (context?.actor_type === "customer" || claims?.actor_type === "customer") return next(refused())
    next()
  }
}

/** Customers are created by the exchange, never by POST /store/customers. */
export function refuseCustomerSignUp() {
  return (_req: MedusaRequest, _res: MedusaResponse, next: MedusaNextFunction) =>
    next(new MedusaError(MedusaError.Types.NOT_ALLOWED, "Sign in with your ATELIER account to create a store account."))
}

/** A customer may edit their own metadata, but not the key that names their Better Auth user. */
export function protectIdentityMetadata() {
  return (req: MedusaRequest, _res: MedusaResponse, next: MedusaNextFunction) => {
    const metadata = (req.body as { metadata?: unknown } | undefined)?.metadata
    if (metadata && typeof metadata === "object" && Object.prototype.hasOwnProperty.call(metadata, BETTER_AUTH_USER_KEY)) {
      return next(new MedusaError(MedusaError.Types.NOT_ALLOWED, `metadata.${BETTER_AUTH_USER_KEY} is set by sign-in.`))
    }
    next()
  }
}
