import { MedusaError, MedusaService } from "@medusajs/framework/utils"

import { sumEntries } from "./balance"
import { CreditAccount } from "./models/credit-account"
import { CreditEntry } from "./models/credit-entry"

export type Account = {
  id: string
  kind: "gift_card" | "store_credit"
  customer_id: string | null
  code_hash: string | null
  code_last4: string | null
  currency_code: string
  note: string | null
  disabled_at: Date | string | null
  created_at: Date | string
}

export type Entry = {
  id: string
  account_id: string
  amount: number
  kind: "issue" | "redeem" | "release" | "refund" | "adjust"
  reference: string | null
  idempotency_key: string
  note: string | null
  created_at: Date | string
}

export type PostEntry = Omit<Entry, "id" | "created_at" | "note"> & { note?: string | null }

// CRUD methods come from MedusaService. Every balance change goes through
// postEntry; callers that spend take the account's lock first
// (src/store-credit.ts withAccountLock), so the check and the debit see the
// same balance.
class StoreCreditModuleService extends MedusaService({ CreditAccount, CreditEntry }) {
  async balances(accountIds: string[]): Promise<Map<string, number>> {
    const result = new Map(accountIds.map((id) => [id, 0]))
    if (!accountIds.length) return result
    const entries = (await this.listCreditEntries({ account_id: accountIds }, { select: ["account_id", "amount", "raw_amount"] })) as unknown as (Entry & {
      raw_amount?: { value?: unknown }
    })[]
    for (const id of accountIds) result.set(id, sumEntries(entries.filter((e) => e.account_id === id)))
    return result
  }

  async balanceOf(accountId: string): Promise<number> {
    return (await this.balances([accountId])).get(accountId) ?? 0
  }

  /** Posts an entry once per idempotency key. `created` is false when the key was already posted. */
  async postEntry(input: PostEntry): Promise<{ entry: Entry; created: boolean }> {
    const [existing] = (await this.listCreditEntries({ idempotency_key: input.idempotency_key })) as unknown as Entry[]
    if (existing) {
      if (existing.account_id !== input.account_id || Number(existing.amount) !== Number(input.amount)) {
        throw new MedusaError(MedusaError.Types.CONFLICT, "This idempotency key was already used for a different credit entry.")
      }
      return { entry: existing, created: false }
    }
    try {
      return { entry: (await this.createCreditEntries(input)) as unknown as Entry, created: true }
    } catch (error) {
      // Two posts of one key at once: the unique index lets one in.
      const [raced] = (await this.listCreditEntries({ idempotency_key: input.idempotency_key })) as unknown as Entry[]
      if (raced) return { entry: raced, created: false }
      throw error
    }
  }
}

export default StoreCreditModuleService
