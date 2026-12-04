import { MedusaError } from "@medusajs/framework/utils"
import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"

import { InsufficientPoints, LedgerConflict, NotAMember } from "../loyalty/ledger"
import { loyalty } from "../loyalty/medusa"
import { LoyaltyPolicyError } from "../loyalty/policy"
import { RewardUnavailable, storeCreditPort } from "../loyalty/ports"

export type RedeemLoyaltyPointsInput = {
  merchant_id: string
  customer_id: string
  points: number
  /** Client-chosen, stable across retries of one redemption. */
  idempotency_key: string
}

type Debited = { merchant_id: string; customer_id: string; key: string; points: number; credit_cents: number; currency_code: string; created: boolean }

function asMedusaError(error: unknown): never {
  if (error instanceof InsufficientPoints || error instanceof NotAMember || error instanceof LoyaltyPolicyError) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, error.message)
  }
  if (error instanceof LedgerConflict) throw new MedusaError(MedusaError.Types.CONFLICT, error.message)
  throw error
}

/**
 * Takes the points off the account under the account lock. A retry with the
 * same key returns the first redemption. Compensation gives the points back
 * (once) when a later step fails.
 */
export const debitLoyaltyPointsStep = createStep(
  "debit-loyalty-points",
  async (input: RedeemLoyaltyPointsInput, { container }) => {
    const result = await loyalty(container)
      .redeem({ merchantId: input.merchant_id, customerId: input.customer_id, points: input.points, key: input.idempotency_key, occurredAt: new Date() })
      .catch(asMedusaError)
    const debited: Debited = {
      merchant_id: input.merchant_id,
      customer_id: input.customer_id,
      key: input.idempotency_key,
      points: input.points,
      credit_cents: result.credit_cents!,
      currency_code: result.currency_code!,
      created: result.created,
    }
    // Only the run that made the debit may give it back: a replay that fails
    // must not return points a first, successful run turned into credit.
    return new StepResponse(debited, debited.created ? debited : undefined)
  },
  async (debited, { container }) => {
    if (!debited) return
    await loyalty(container).releaseRedemption({ merchantId: debited.merchant_id, customerId: debited.customer_id, key: debited.key, occurredAt: new Date() })
  },
)

/** Issues the reward as store credit through the #124 port, keyed by the redemption so a retry posts once. */
export const issueRewardCreditStep = createStep("issue-loyalty-reward-credit", async (debited: Debited, { container }) => {
  const port = storeCreditPort(container)
  if (!port) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, new RewardUnavailable().message)
  const issued = await port.issue({
    customerId: debited.customer_id,
    amount: debited.credit_cents / 100,
    currencyCode: debited.currency_code,
    idempotencyKey: `loyalty:${debited.merchant_id}:${debited.key}`,
    note: `Rewards: ${debited.points} points`,
  })
  return new StepResponse({ ...debited, reference: issued.reference })
})

export const redeemLoyaltyPointsWorkflow = createWorkflow("redeem-loyalty-points", (input: RedeemLoyaltyPointsInput) => {
  const debited = debitLoyaltyPointsStep(input)
  return new WorkflowResponse(issueRewardCreditStep(debited))
})
