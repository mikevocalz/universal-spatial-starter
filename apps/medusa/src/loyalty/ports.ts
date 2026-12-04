// Narrow ports to the neighbouring drafts, so loyalty stands on main without
// them:
// - store credit (#124, src/store-credit.ts on feat/medusa-complete-extended-commerce):
//   a redemption becomes store credit through `issue`, which maps onto that
//   branch's `adjustCustomerCredit(container, customerId, { amount,
//   currency_code, idempotency_key, note })`.
// - messaging (#126, enqueueNotification on feat/medusa-complete-transactional-messaging):
//   see src/marketing/ports.ts.
// An adapter is registered in the Medusa container under the key below (a
// loader or the adapter's own module does that once the dependency lands).
// With none registered, the port fails closed: no reward is issued, and the
// redemption workflow gives the points back.
import type { MedusaContainer } from "@medusajs/framework/types"

export const STORE_CREDIT_PORT = "loyaltyStoreCreditPort"

export type IssueStoreCredit = {
  customerId: string
  /** Major units, as Medusa amounts are (12.5 is 12.50). */
  amount: number
  currencyCode: string
  /** Stable across retries: the redemption key. The adapter must post once per key. */
  idempotencyKey: string
  note: string
}

export interface StoreCreditPort {
  issue(input: IssueStoreCredit): Promise<{ reference: string }>
}

export class RewardUnavailable extends Error {
  constructor() {
    super("Rewards can't be turned into store credit here yet.")
    this.name = "RewardUnavailable"
  }
}

export function storeCreditPort(container: MedusaContainer): StoreCreditPort | null {
  return container.hasRegistration(STORE_CREDIT_PORT) ? container.resolve<StoreCreditPort>(STORE_CREDIT_PORT) : null
}
