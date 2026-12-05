import type { AuthenticatedMedusaRequest } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import type { BuyerRole, PaymentTerms } from "../modules/b2b/service"
import { BUYER_ROLES, PAYMENT_TERMS } from "./accounts"

// Request parsing shared by the B2B routes. Bodies are checked by hand, as
// the other routes in src/api do.

export const invalid = (message: string) => new MedusaError(MedusaError.Types.INVALID_DATA, message)

export function body(req: { body?: unknown }): Record<string, unknown> {
  const value = req.body
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

export function paymentTerms(value: unknown): PaymentTerms | undefined {
  if (value === undefined) return undefined
  if (typeof value === "string" && (PAYMENT_TERMS as readonly string[]).includes(value)) return value as PaymentTerms
  throw invalid(`payment_terms is one of ${PAYMENT_TERMS.join(", ")}.`)
}

export function role(value: unknown): BuyerRole {
  if (value === undefined) return "buyer"
  if (typeof value === "string" && (BUYER_ROLES as readonly string[]).includes(value)) return value as BuyerRole
  throw invalid(`role is one of ${BUYER_ROLES.join(", ")}.`)
}

export function flag(value: unknown, name: string): boolean | undefined {
  if (value === undefined) return undefined
  if (typeof value === "boolean") return value
  throw invalid(`${name} is true or false.`)
}

export function id(value: unknown, name: string): string {
  if (typeof value === "string" && /^[A-Za-z0-9_]{1,128}$/.test(value)) return value
  throw invalid(`${name} is required.`)
}

export function actor(req: AuthenticatedMedusaRequest, type: "user" | "customer"): string {
  const actorId = req.auth_context?.actor_id
  if (!actorId || req.auth_context.actor_type !== type) throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Sign in first.")
  return actorId
}
