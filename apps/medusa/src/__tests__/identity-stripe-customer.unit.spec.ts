// The session exchange's half of reusing Better Auth's Stripe customer
// (src/identity/session.ts): the verified token's stripe_customer_id reaches
// the Medusa customer's metadata, and nothing else does.
import { identityMetadata, identityMetadataIsStale, readStripeCustomerId, readVerifiedClaims, STRIPE_CUSTOMER_KEY } from "../identity/session"

const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url")
const token = (claims: Record<string, unknown>) => `${b64({ alg: "EdDSA" })}.${b64({ sub: "7", email: "Ada@Example.com", exp: 2_000_000_000, ...claims })}.sig`

describe("stripe_customer_id from the verified token", () => {
  it("reads the claim only when it is a Stripe customer id", () => {
    expect(readVerifiedClaims(token({ stripe_customer_id: "cus_Abc123" })).stripeCustomerId).toBe("cus_Abc123")
    expect(readVerifiedClaims(token({})).stripeCustomerId).toBeUndefined()
    for (const junk of ["", "cus_", "acct_123", "cus_abc;drop", 42, { id: "cus_x" }, null]) {
      expect(readVerifiedClaims(token({ stripe_customer_id: junk })).stripeCustomerId).toBeUndefined()
    }
    expect(readStripeCustomerId(` cus_Abc`)).toBeUndefined()
  })

  it("sets it on a new customer, beside the Better Auth key", () => {
    expect(identityMetadata(undefined, { sub: "7", stripeCustomerId: "cus_Abc" })).toEqual({ better_auth_user_id: "7", [STRIPE_CUSTOMER_KEY]: "cus_Abc" })
    expect(identityMetadata(undefined, { sub: "7" })).toEqual({ better_auth_user_id: "7" })
  })

  it("keeps the customer's own keys, replaces a stale id, and unsets one the token no longer names", () => {
    const existing = { better_auth_user_id: "7", favourite: "oak", [STRIPE_CUSTOMER_KEY]: "cus_Old" }
    expect(identityMetadata(existing, { sub: "7", stripeCustomerId: "cus_New" })).toEqual({ ...existing, [STRIPE_CUSTOMER_KEY]: "cus_New" })
    // "" is Medusa's way to remove a metadata key, and reads as none.
    expect(identityMetadata(existing, { sub: "7" })).toEqual({ ...existing, [STRIPE_CUSTOMER_KEY]: "" })
    expect(identityMetadata({ favourite: "oak" }, { sub: "7" })).toEqual({ favourite: "oak", better_auth_user_id: "7" })
  })

  it("is stale only when the token and the metadata disagree", () => {
    const current = { better_auth_user_id: "7", [STRIPE_CUSTOMER_KEY]: "cus_Abc" }
    expect(identityMetadataIsStale(current, { sub: "7", stripeCustomerId: "cus_Abc" })).toBe(false)
    expect(identityMetadataIsStale(current, { sub: "7", stripeCustomerId: "cus_New" })).toBe(true)
    expect(identityMetadataIsStale(current, { sub: "7" })).toBe(true)
    expect(identityMetadataIsStale({ better_auth_user_id: "7", [STRIPE_CUSTOMER_KEY]: "" }, { sub: "7" })).toBe(false)
    expect(identityMetadataIsStale({ better_auth_user_id: "7" }, { sub: "7", stripeCustomerId: "cus_Abc" })).toBe(true)
    expect(identityMetadataIsStale({ better_auth_user_id: "8", [STRIPE_CUSTOMER_KEY]: "cus_Abc" }, { sub: "7", stripeCustomerId: "cus_Abc" })).toBe(true)
  })
})
