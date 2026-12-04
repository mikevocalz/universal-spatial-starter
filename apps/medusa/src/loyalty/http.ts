// Shared by the loyalty and marketing routes: error mapping, the program a
// Store API request is under, and the shapes the API returns.
import type { MedusaRequest } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { InsufficientPoints, LedgerConflict, NotAMember, type AccountSummary, type LedgerEntry } from "./ledger"
import { programForSalesChannel } from "./medusa"
import { LoyaltyPolicyError, type LoyaltyProgram } from "./policy"

/** Runs `fn`, turning ledger and policy errors into Medusa HTTP errors. */
export async function mapLoyaltyErrors<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn()
  } catch (error) {
    if (error instanceof LoyaltyPolicyError) throw new MedusaError(MedusaError.Types.INVALID_DATA, error.message)
    if (error instanceof InsufficientPoints || error instanceof NotAMember) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, error.message)
    if (error instanceof LedgerConflict) throw new MedusaError(MedusaError.Types.CONFLICT, error.message)
    throw error
  }
}

/** The program bound to the request's publishable key (its sales channels, in order); 404 when there is none. */
export async function storeProgram(req: MedusaRequest): Promise<LoyaltyProgram> {
  const channels = (req as MedusaRequest & { publishable_key_context?: { sales_channel_ids?: string[] } }).publishable_key_context?.sales_channel_ids ?? []
  for (const channel of channels) {
    const program = await programForSalesChannel(req.scope, channel)
    if (program?.enabled) return program
  }
  throw new MedusaError(MedusaError.Types.NOT_FOUND, "This store has no rewards program.")
}

export function publicProgram(p: LoyaltyProgram) {
  return {
    currency_code: p.currency_code,
    points_per_unit: p.points_per_unit,
    expiry_days: p.expiry_days,
    points_per_credit_unit: p.points_per_credit_unit,
    min_redeem_points: p.min_redeem_points,
    tiers: p.tiers,
  }
}

/** A ledger line as the customer sees it: no idempotency keys or staff notes. */
export function customerEntry(e: LedgerEntry) {
  return {
    id: e.id,
    kind: e.kind,
    points: e.points,
    order_id: e.source_type === "order" ? e.source_id : null,
    occurred_at: e.occurred_at,
    expires_at: e.expires_at,
  }
}

export function customerSummary(s: AccountSummary) {
  return { ...s, merchant_id: undefined, history: s.history.map(customerEntry) }
}

export function stringBody(req: MedusaRequest): Record<string, unknown> {
  const body = req.body
  return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : {}
}
