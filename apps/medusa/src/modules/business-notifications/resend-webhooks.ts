// Keep only a signed delivery correlation and terminal outcome, never the
// provider envelope (which contains recipients, subjects and SMTP details).
import { Resend } from "resend"

import { DELIVERY_TABLE, RESEND_RECEIPT_TABLE, type OutboxConnection } from "./outbox"

const DELIVERY_ID = /^bndl_[a-f0-9]{24}$/
const MESSAGE_ID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/
const EVENT_ID = /^msg_[A-Za-z0-9_-]{1,124}$/
const MAX_BYTES = 128 * 1024
const outcomes = {
  "email.delivered": "delivered",
  "email.bounced": "resend_bounced",
  "email.complained": "resend_complained",
  "email.suppressed": "resend_suppressed",
} as const

type Outcome = (typeof outcomes)[keyof typeof outcomes]
type Receipt = { eventId: string; providerId: string; deliveryId: string; outcome: Outcome }
type Headers = Record<string, string | string[] | undefined>

export function resendWebhookSecret(raw: string | undefined): string | null {
  const value = raw?.trim() ?? ""
  if (!/^whsec_[A-Za-z0-9+/]{22,128}={0,2}$/.test(value)) return null
  return value
}

export function parseResendReceipt(
  raw: Buffer | undefined,
  headers: Headers,
  webhookSecret: string,
): { kind: "invalid" } | { kind: "ignored" } | { kind: "ok"; receipt: Receipt } {
  const id = headers["svix-id"]
  const timestamp = headers["svix-timestamp"]
  const signature = headers["svix-signature"]
  if (!raw?.length || raw.length > MAX_BYTES || typeof id !== "string" || !EVENT_ID.test(id) ||
    typeof timestamp !== "string" || !/^\d{1,12}$/.test(timestamp) ||
    typeof signature !== "string" || signature.length > 1024) return { kind: "invalid" }

  const payload = raw.toString("utf8")
  if (!Buffer.from(payload, "utf8").equals(raw)) return { kind: "invalid" }

  // The SDK verifier only uses the configured signing secret locally. No
  // sending API key, provider request, or outgoing email is involved.
  let event: ReturnType<Resend["webhooks"]["verify"]>
  try {
    event = new Resend("local-webhook-verifier").webhooks.verify({
      payload, headers: { id, timestamp, signature }, webhookSecret,
    })
  } catch {
    return { kind: "invalid" }
  }
  if (!event || typeof event !== "object" || !Object.prototype.hasOwnProperty.call(outcomes, event.type) || !("data" in event) ||
    !event.data || typeof event.data !== "object" || !("email_id" in event.data) || !("tags" in event.data)) return { kind: "ignored" }
  const providerId = event.data.email_id
  const tags = event.data.tags as Record<string, unknown> | null | undefined
  const deliveryId = tags?.starter_delivery
  if (typeof providerId !== "string" || !MESSAGE_ID.test(providerId) ||
    typeof deliveryId !== "string" || !DELIVERY_ID.test(deliveryId)) return { kind: "ignored" }
  return { kind: "ok", receipt: { eventId: id, providerId, deliveryId, outcome: outcomes[event.type as keyof typeof outcomes] } }
}

// Compare with the current row both before selecting candidates and after
// acquiring its update lock. A late delivery event cannot overwrite a newer
// terminal failure even if concurrent webhook requests use different snapshots.
const ADVANCES = `(
  d.status = 'sent' or
  (d.status = 'delivered' and r.outcome <> 'delivered') or
  (d.status = 'failed' and (
    (d.reason = 'resend_bounced' and r.outcome in ('resend_suppressed', 'resend_complained')) or
    (d.reason = 'resend_suppressed' and r.outcome = 'resend_complained')
  ))
)`

async function reconcile(db: OutboxConnection, filter?: { deliveryId: string; providerId: string }): Promise<void> {
  await db.raw(
    `with strongest as (
      select distinct on (r.delivery_id) r.delivery_id, r.provider_id, r.outcome
      from ${RESEND_RECEIPT_TABLE} r join ${DELIVERY_TABLE} d
        on d.id = r.delivery_id and d.channel = 'email' and d.provider_message_id = r.provider_id
      where ${ADVANCES}${filter ? " and d.id = ? and d.provider_message_id = ?" : ""}
      order by r.delivery_id, case r.outcome when 'resend_complained' then 4 when 'resend_suppressed' then 3 when 'resend_bounced' then 2 else 1 end desc
      limit ?
    )
    update ${DELIVERY_TABLE} d
    set status = case when r.outcome = 'delivered' then 'delivered' else 'failed' end,
        reason = nullif(r.outcome, 'delivered'), last_error = null, updated_at = now()
    from strongest r
    where d.id = r.delivery_id and d.channel = 'email' and d.provider_message_id = r.provider_id and ${ADVANCES}`,
    filter ? [filter.deliveryId, filter.providerId, 1] : [50],
  )
}

/** Applies the highest terminal observation, after the dispatcher has saved the exact provider id. */
export function applyResendReceipt(db: OutboxConnection, deliveryId: string, providerId: string): Promise<void> {
  return reconcile(db, { deliveryId, providerId })
}

/** Bounded crash/race recovery even if a webhook and dispatch overlap. */
export function reconcileResendReceipts(db: OutboxConnection): Promise<void> {
  return reconcile(db)
}

/** Stores a verified receipt even if the provider beats the dispatcher's save. */
export async function storeResendReceipt(db: OutboxConnection, receipt: Receipt): Promise<void> {
  await db.raw(
    `insert into ${RESEND_RECEIPT_TABLE} (event_id, delivery_id, provider_id, outcome)
     select ?, id, ?, ? from ${DELIVERY_TABLE}
     where id = ? and channel = 'email' and (provider_message_id is null or provider_message_id = ?)
     on conflict do nothing`,
    [receipt.eventId, receipt.providerId, receipt.outcome, receipt.deliveryId, receipt.providerId],
  )
  await applyResendReceipt(db, receipt.deliveryId, receipt.providerId)
}
