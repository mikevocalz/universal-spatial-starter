import { INFRA_SCHEMA } from "../../infra/postgres/config"

export const BUSINESS_ORDER_OCCURRENCE_TABLE = `${INFRA_SCHEMA}.business_order_occurrence`

// Medusa's Postgres connection and transactions both expose this Knex subset.
export type OccurrenceConnection = {
  raw(sql: string, bindings?: string[]): PromiseLike<{ rows: { order_id: string }[] }>
}

export function orderNotificationCaptureEnabled(env: { [name: string]: string | undefined }): boolean {
  return env.BUSINESS_NOTIFICATION_CAPTURE_ENABLED === "true"
}

/**
 * Reserve the immutable "accepted" occurrence of a Medusa order, once.
 * Can share a producer's caller-owned transaction. Does not look up PII,
 * derive recipients, or send. Separate per-channel attempts belong downstream.
 */
export async function recordOrderAccepted(db: OccurrenceConnection, orderId: string): Promise<boolean> {
  if (!/^order_[A-Za-z0-9_-]{1,128}$/.test(orderId)) throw new Error("Invalid Medusa order id for notification occurrence")
  const { rows } = await db.raw(
    `insert into ${BUSINESS_ORDER_OCCURRENCE_TABLE} (order_id, event, occurrence_id)
     values (?, 'order_accepted', ?)
     on conflict (order_id, event, occurrence_id) do nothing
     returning order_id`,
    [orderId, orderId],
  )
  return rows.length === 1
}
