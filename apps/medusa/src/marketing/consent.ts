// Marketing consent per merchant and customer, kept apart from transactional
// notification preferences. No row means no consent: marketing is opt-in.
// Every change is appended to marketing_consent_event as the audit trail.
import type { LedgerConnection, LedgerDb } from "../loyalty/ledger"
import { LoyaltyPolicyError, requireIdentifier } from "../loyalty/policy"

export type ConsentStatus = "opted_in" | "opted_out"
export type Consent = { merchant_id: string; customer_id: string; status: ConsentStatus | "none"; source: string | null; updated_at: Date | null }

const SOURCE = /^[a-z0-9_:-]{1,64}$/

export async function readConsent(db: LedgerConnection, merchantId: string, customerId: string): Promise<Consent> {
  const { rows: [row] } = await db.raw<Consent>(
    `select merchant_id, customer_id, status, source, updated_at from marketing_consent where merchant_id = ? and customer_id = ?`,
    [merchantId, customerId],
  )
  return row ?? { merchant_id: merchantId, customer_id: customerId, status: "none", source: null, updated_at: null }
}

export async function hasMarketingConsent(db: LedgerConnection, merchantId: string, customerId: string): Promise<boolean> {
  return (await readConsent(db, merchantId, customerId)).status === "opted_in"
}

/**
 * Records a choice. A change older than the stored one is ignored, so a late
 * replay of an old opt-in cannot undo a newer opt-out. Opting out also
 * suppresses every marketing send still pending for the customer.
 */
export async function setConsent(
  db: LedgerDb,
  input: { merchantId: string; customerId: string; status: ConsentStatus; source: string; at: Date },
): Promise<Consent> {
  requireIdentifier(input.merchantId, "merchant_id")
  requireIdentifier(input.customerId, "customer_id")
  if (input.status !== "opted_in" && input.status !== "opted_out") throw new LoyaltyPolicyError("Expected opted_in or opted_out.")
  if (!SOURCE.test(input.source)) throw new LoyaltyPolicyError("Expected a short consent source.")
  return db.transaction(async (trx) => {
    const { rows: [row] } = await trx.raw<Consent>(
      `insert into marketing_consent (merchant_id, customer_id, status, source, updated_at) values (?, ?, ?, ?, ?)
       on conflict (merchant_id, customer_id) do update set status = excluded.status, source = excluded.source, updated_at = excluded.updated_at
         where marketing_consent.updated_at <= excluded.updated_at
       returning merchant_id, customer_id, status, source, updated_at`,
      [input.merchantId, input.customerId, input.status, input.source, input.at],
    )
    if (!row) return readConsent(trx, input.merchantId, input.customerId)
    await trx.raw(
      `insert into marketing_consent_event (merchant_id, customer_id, status, source, created_at) values (?, ?, ?, ?, ?)`,
      [input.merchantId, input.customerId, input.status, input.source, input.at],
    )
    if (input.status === "opted_out") {
      await trx.raw(
        `update marketing_send set status = 'suppressed', reason = 'opted_out', updated_at = now()
          where merchant_id = ? and customer_id = ? and status = 'pending'`,
        [input.merchantId, input.customerId],
      )
    }
    return row
  })
}
