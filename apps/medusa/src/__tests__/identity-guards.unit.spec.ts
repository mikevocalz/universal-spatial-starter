import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import {
  closeGenericProviderRoute,
  protectIdentityMetadata,
  refuseCustomerSignUp,
  refuseCustomerTokenRenewal,
  unverifiedBearerClaims,
} from "../api/identity-guards"
import { splitName } from "../identity/session"
import { readVerifierOptions } from "../modules/better-auth/verify"

const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url")
const bearer = (claims: Record<string, unknown>) => `Bearer ${b64({ alg: "HS256" })}.${b64(claims)}.sig`

function run(guard: (req: MedusaRequest, res: MedusaResponse, next: (error?: unknown) => void) => void, req: Partial<MedusaRequest>) {
  let passed: unknown = "not called"
  guard({ headers: {}, ...req } as MedusaRequest, {} as MedusaResponse, (error?: unknown) => (passed = error))
  return passed
}

describe("identity guards", () => {
  it("refuses customer tokens on the session and refresh routes, and lets staff through", () => {
    expect(run(refuseCustomerTokenRenewal(), { headers: { authorization: bearer({ actor_type: "customer" }) } })).toBeDefined()
    expect(run(refuseCustomerTokenRenewal(), { auth_context: { actor_type: "customer" } } as never)).toBeDefined()
    expect(run(refuseCustomerTokenRenewal(), { headers: { authorization: bearer({ actor_type: "user" }) } })).toBeUndefined()
    expect(run(refuseCustomerTokenRenewal(), {})).toBeUndefined()
  })

  it("closes the generic provider routes and customer sign-up", () => {
    expect(run(closeGenericProviderRoute(), {})).toBeDefined()
    expect(run(closeGenericProviderRoute(), { params: { auth_provider: "Better-Auth" } })).toBeDefined()
    expect(run(closeGenericProviderRoute(), { params: { auth_provider: "emailpass" } })).toBeUndefined()
    expect(run(refuseCustomerSignUp(), {})).toBeDefined()
  })

  it("protects the Better Auth and Stripe customer keys in customer metadata, and nothing else", () => {
    expect(run(protectIdentityMetadata(), { body: { metadata: { better_auth_user_id: "1" } } })).toBeDefined()
    // A customer pointing their payments at someone else's Stripe customer.
    expect(run(protectIdentityMetadata(), { body: { metadata: { stripe_customer_id: "cus_someoneElse" } } })).toBeDefined()
    expect(run(protectIdentityMetadata(), { body: { metadata: { stripe_customer_id: "" } } })).toBeDefined()
    expect(run(protectIdentityMetadata(), { body: { metadata: { favourite: "oak" } } })).toBeUndefined()
    expect(run(protectIdentityMetadata(), { body: { first_name: "Ada" } })).toBeUndefined()
  })

  it("reads bearer claims without trusting them, and ignores junk", () => {
    expect(unverifiedBearerClaims({ headers: { authorization: bearer({ actor_type: "user" }) } } as MedusaRequest)).toEqual({ actor_type: "user" })
    expect(unverifiedBearerClaims({ headers: { authorization: "Bearer not-a-jwt" } } as MedusaRequest)).toBeUndefined()
    expect(unverifiedBearerClaims({ headers: {} } as MedusaRequest)).toBeUndefined()
  })
})

describe("splitName", () => {
  it("splits on the first space", () => {
    expect(splitName("Ada Lovelace King")).toEqual({ first_name: "Ada", last_name: "Lovelace King" })
    expect(splitName("Ada")).toEqual({ first_name: "Ada", last_name: null })
    expect(splitName(undefined)).toEqual({ first_name: null, last_name: null })
  })
})

describe("readVerifierOptions", () => {
  const base = { issuer: "https://atelier.example", audience: "https://atelier.example" }
  it("needs https for the JWKS except on localhost", () => {
    expect(readVerifierOptions({ ...base, jwksUrl: "https://atelier.example/payload-api/auth/jwks" }).maxTokenAgeSeconds).toBe(900)
    expect(() => readVerifierOptions({ ...base, jwksUrl: "http://atelier.example/payload-api/auth/jwks" })).toThrow(/https/)
    expect(readVerifierOptions({ ...base, jwksUrl: "http://localhost:3000/payload-api/auth/jwks" }).jwksUrl).toContain("localhost")
  })
  it("refuses a missing issuer or audience", () => {
    expect(() => readVerifierOptions({ jwksUrl: "https://atelier.example/jwks", issuer: "https://atelier.example" })).toThrow(/audience/)
  })
})
