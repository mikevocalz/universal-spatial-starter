import { DELIVERY_TABLE, RESEND_RECEIPT_TABLE, type OutboxConnection } from "./outbox"

export type ResendReceiptEvidence = "off" | "not_observed" | "observed"

/** Aggregate evidence only. A receipt counts once its provider id matches the
 * dispatched email. No recipient or provider/message id leaves this query. */
export async function resendReceiptEvidence(db: OutboxConnection, enabled: boolean): Promise<ResendReceiptEvidence> {
  if (!enabled) return "off"
  const { rows } = await db.raw(
    `select exists (
      select 1 from ${RESEND_RECEIPT_TABLE} r join ${DELIVERY_TABLE} d
      on d.id = r.delivery_id and d.channel = 'email' and d.provider_message_id = r.provider_id
    ) as observed`,
  )
  return rows[0]?.observed === true ? "observed" : "not_observed"
}
