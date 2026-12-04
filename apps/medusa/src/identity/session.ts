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
//    (updateCustomersWorkflow), so Better Auth stays the owner of both. So
//    does the token's `stripe_customer_id`, copied into the customer's
//    metadata, where the Stripe provider reuses it as the account holder
//    instead of creating a second Stripe customer (src/modules/stripe,
//    docs/adr/0015-commerce-and-stripe-boundary.md). Only the verified token
//    sets it; the request body carries nothing else, and
//    protectIdentityMetadata keeps the customer from writing it.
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

/**
 * The customer metadata key that names the Stripe customer Better Auth made
 * for this user (@better-auth/stripe, packages/payload/src/auth/options.ts
 * `definePayload`). Read by src/modules/stripe/service.ts.
 */
export const STRIPE_CUSTOMER_KEY = "stripe_customer_id"

/**
 * The customer metadata key holding the phone number Better Auth has
 * verified (E.164), copied from the token's `phone_number` only when its
 * `phone_number_verified` is true. Verification is not SMS consent: the
 * notification dispatcher also needs a recorded opt-in for this same number
 * (src/modules/business-notifications/preferences.ts).
 */
export const VERIFIED_PHONE_KEY = "better_auth_verified_phone"

/** The keys only sign-in writes (src/api/identity-guards.ts). */
export const IDENTITY_METADATA_KEYS = [BETTER_AUTH_USER_KEY, STRIPE_CUSTOMER_KEY, VERIFIED_PHONE_KEY] as const

/** A verified E.164 number from the token, or undefined. */
export function readVerifiedPhone(phone: unknown, verified: unknown): string | undefined {
  return verified === true && typeof phone === "string" && /^\+[1-9]\d{6,14}$/.test(phone) ? phone : undefined
}

/** A Stripe customer id (https://docs.stripe.com/api/customers/object#customer_object-id), or undefined. */
export function readStripeCustomerId(value: unknown): string | undefined {
  return typeof value === "string" && /^cus_[A-Za-z0-9]{1,250}$/.test(value) ? value : undefined
}

export type CustomerSession = {
  token: string
  customer_id: string
  /** When the Medusa token stops working: the Better Auth token's own expiry. */
  expires_at: string
}

type Claims = { sub: string; email: string; name?: string; exp: number; stripeCustomerId?: string; verifiedPhone?: string }

/**
 * The payload of a token the provider has already verified. Call it only
 * after `auth.authenticate` has accepted this same token.
 */
export function readVerifiedClaims(token: string): Claims {
  const part = token.split(".")[1] ?? ""
  const claims = JSON.parse(Buffer.from(part, "base64url").toString("utf8")) as Record<string, unknown>
  return {
    sub: String(claims.sub),
    email: String(claims.email).toLowerCase(),
    name: typeof claims.name === "string" && claims.name.trim() ? claims.name.trim().slice(0, 120) : undefined,
    exp: Number(claims.exp),
    stripeCustomerId: readStripeCustomerId(claims.stripe_customer_id),
    verifiedPhone: readVerifiedPhone(claims.phone_number, claims.phone_number_verified),
  }
}

/**
 * The customer's metadata with the identity keys set from the token. A Stripe
 * customer the token no longer names (Better Auth's `customer.deleted`
 * webhook cleared it) is unset with "", Medusa's way to remove a metadata
 * key; readStripeCustomerId reads "" as none either way.
 */
export function identityMetadata(
  existing: Record<string, unknown> | null | undefined,
  claims: Pick<Claims, "sub" | "stripeCustomerId" | "verifiedPhone">,
): Record<string, unknown> {
  const next: Record<string, unknown> = { ...(existing ?? {}), [BETTER_AUTH_USER_KEY]: claims.sub }
  if (claims.stripeCustomerId) next[STRIPE_CUSTOMER_KEY] = claims.stripeCustomerId
  else if (STRIPE_CUSTOMER_KEY in next) next[STRIPE_CUSTOMER_KEY] = ""
  if (claims.verifiedPhone) next[VERIFIED_PHONE_KEY] = claims.verifiedPhone
  else if (VERIFIED_PHONE_KEY in next) next[VERIFIED_PHONE_KEY] = ""
  return next
}

/** Whether the identity keys in the customer's metadata differ from the token's. */
export function identityMetadataIsStale(
  existing: Record<string, unknown> | null | undefined,
  claims: Pick<Claims, "sub" | "stripeCustomerId" | "verifiedPhone">,
): boolean {
  const phone = readVerifiedPhone(existing?.[VERIFIED_PHONE_KEY], true)
  return (
    existing?.[BETTER_AUTH_USER_KEY] !== claims.sub ||
    readStripeCustomerId(existing?.[STRIPE_CUSTOMER_KEY]) !== claims.stripeCustomerId ||
    phone !== claims.verifiedPhone
  )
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
          customerData: { email: claims.email, ...names, metadata: identityMetadata(undefined, claims) },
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
    identityMetadataIsStale(customer.metadata, claims)
  if (stale) {
    try {
      await updateCustomersWorkflow(scope).run({
        input: {
          selector: { id: linked },
          update: { email: claims.email, ...names, metadata: identityMetadata(customer.metadata, claims) },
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
