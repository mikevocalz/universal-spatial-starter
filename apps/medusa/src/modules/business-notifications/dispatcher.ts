// The outbox worker. Any number of processes may run it at once:
//
// - claim: one UPDATE … WHERE id IN (SELECT … FOR UPDATE SKIP LOCKED) moves
//   due deliveries to `sending` under a lease named for this worker, so two
//   workers never hold the same delivery;
// - crash recovery: a `sending` row whose lease has expired is due again,
//   and the next worker reclaims it;
// - fencing: every completion is conditional on still holding the lease, so
//   a worker that lost its lease (it stalled past expiry) cannot overwrite
//   the reclaiming worker's outcome;
// - consent is re-read for every send (./recipients.ts), so a revocation or
//   STOP that lands after enqueue still stops the message;
// - retries: transient provider errors back off exponentially (with jitter)
//   until MAX_ATTEMPTS, then the delivery joins the failure queue (`failed`);
//   permanent errors (invalid number, rejected credentials) fail at once.
//
// Duplicates: the delivery row is the unit of work, unique per notification
// and channel. Resend gets the delivery id as its idempotency key. Twilio and
// Expo have none, so the one window left is a worker that dies after the
// provider accepted and before its own write; the lease (default 120 s) is
// far longer than the provider timeout (10 s) to keep that to a crash.
import { channelEligibility, isNotificationEvent, type ChannelEligibilityInput, type NotificationChannel } from "./events"
import { ProviderError, type ProviderSet } from "./providers"
import type { RecipientDirectory } from "./recipients"
import { redactText } from "./redact"
import { renderMessage } from "./templates"
import { ATTEMPT_TABLE, DELIVERY_TABLE, NOTIFICATION_TABLE, type NotificationContext, type OutboxConnection } from "./outbox"
import { setSmsStopped } from "./preferences"
import { applyResendReceipt } from "./resend-webhooks"

export const MAX_ATTEMPTS = 6
/** Delivery reason for an SMS skipped because Twilio is not configured. */
export const SMS_NOT_CONFIGURED = "sms_not_configured"
export const DEFAULT_LEASE_SECONDS = 120

/** Seconds before retry `attempt` (1-based): 30 s doubling to at most an hour, ±20% jitter. */
export function backoffSeconds(attempt: number, random: () => number = Math.random): number {
  const base = Math.min(30 * 2 ** Math.max(attempt - 1, 0), 3600)
  return Math.round(base * (0.8 + 0.4 * random()))
}

export function dispatchEnabled(env: { [name: string]: string | undefined }): boolean {
  return env.BUSINESS_NOTIFICATION_DISPATCH_ENABLED === "true"
}

export type DispatchDeps = {
  db: OutboxConnection
  providers: ProviderSet
  directory: RecipientDirectory
  /** Names this worker in leases and attempt rows. */
  workerId: string
  leaseSeconds?: number
  maxAttempts?: number
  timeZone?: string
  random?: () => number
  logger?: { info(message: string): void; warn(message: string): void }
}

export type DispatchSummary = { claimed: number; sent: number; retried: number; failed: number; suppressed: number; lostLease: number }

type Claimed = {
  id: string
  channel: NotificationChannel
  attempts: number
  reclaimed: boolean
  notification_id: string
  occurrence_id: string
  event: string
  subject_type: "order" | "appointment"
  subject_id: string
  customer_id: string | null
  context: NotificationContext
}

async function claim(deps: DispatchDeps, limit: number): Promise<Claimed[]> {
  const { rows } = await deps.db.raw(
    `with due as (
       select id, status = 'sending' as reclaimed from ${DELIVERY_TABLE}
       where (status = 'pending' and next_attempt_at <= now()) or (status = 'sending' and lease_expires_at < now())
       order by next_attempt_at
       limit ?
       for update skip locked
     ), claimed as (
       update ${DELIVERY_TABLE} d
       set status = 'sending', lease_owner = ?, lease_expires_at = now() + make_interval(secs => ?),
           attempts = d.attempts + 1, updated_at = now()
       from due where d.id = due.id
       returning d.id, d.channel, d.attempts, d.notification_id, due.reclaimed
     )
     select c.id, c.channel, c.attempts, c.reclaimed, c.notification_id,
            n.event, n.subject_type, n.subject_id, n.customer_id, n.occurrence_id, n.context
     from claimed c join ${NOTIFICATION_TABLE} n on n.id = c.notification_id`,
    [limit, deps.workerId, deps.leaseSeconds ?? DEFAULT_LEASE_SECONDS],
  )
  return rows as Claimed[]
}

type Outcome =
  | { kind: "sent"; providerMessageId: string }
  | { kind: "suppressed"; reason: string }
  | { kind: "failed"; reason: string; error?: string }
  | { kind: "retry"; reason: string; error: string; delaySeconds: number }

/** Writes the outcome if this worker still holds the lease. Returns false when it lost it. */
async function complete(deps: DispatchDeps, row: Claimed, outcome: Outcome, startedAt: Date): Promise<boolean> {
  const status = outcome.kind === "retry" ? "pending" : outcome.kind
  const { rows } = await deps.db.raw(
    `with done as (
       update ${DELIVERY_TABLE}
       set status = ?, lease_owner = null, lease_expires_at = null,
           provider_message_id = coalesce(?, provider_message_id),
           reason = ?, last_error = ?,
           next_attempt_at = case when ?::int is null then next_attempt_at else now() + make_interval(secs => ?::int) end,
           updated_at = now()
       where id = ? and status = 'sending' and lease_owner = ?
       returning id
     )
     insert into ${ATTEMPT_TABLE} (delivery_id, attempt, worker, outcome, reason, error, provider_message_id, started_at)
     select ?, ?, ?, case when exists (select 1 from done) then ? else 'lost_lease' end, ?, ?, ?, ?
     returning outcome`,
    [
      status,
      outcome.kind === "sent" ? outcome.providerMessageId : null,
      outcome.kind === "sent" ? null : outcome.reason,
      outcome.kind === "failed" || outcome.kind === "retry" ? (outcome.error ?? null) : null,
      outcome.kind === "retry" ? outcome.delaySeconds : null,
      outcome.kind === "retry" ? outcome.delaySeconds : null,
      row.id,
      deps.workerId,
      row.id,
      row.attempts,
      deps.workerId,
      outcome.kind,
      outcome.kind === "sent" ? null : outcome.reason,
      outcome.kind === "failed" || outcome.kind === "retry" ? (outcome.error ?? null) : null,
      outcome.kind === "sent" ? outcome.providerMessageId : null,
      startedAt.toISOString(),
    ],
  )
  return rows[0]?.outcome !== "lost_lease"
}

async function deliver(deps: DispatchDeps, row: Claimed): Promise<Outcome> {
  const maxAttempts = deps.maxAttempts ?? MAX_ATTEMPTS
  if (!isNotificationEvent(row.event)) return { kind: "failed", reason: "unknown_event" }
  if (row.reclaimed && row.attempts > maxAttempts) return { kind: "failed", reason: "attempts_exhausted" }
  let recipient
  try {
    recipient = await deps.directory.lookup({ id: row.notification_id, event: row.event, subjectType: row.subject_type, subjectId: row.subject_id, customerId: row.customer_id })
  } catch (error) {
    const message = redactText(`recipient lookup failed: ${(error as Error).message}`)
    if (row.attempts >= maxAttempts) return { kind: "failed", reason: "attempts_exhausted", error: message }
    return { kind: "retry", reason: "recipient_unavailable", error: message, delaySeconds: backoffSeconds(row.attempts, deps.random) }
  }
  const eligible = channelEligibility(row.channel, recipient)
  if (!eligible.ok) return { kind: "suppressed", reason: eligible.reason }
  const provider = deps.providers[row.channel]
  // SMS is optional: with no Twilio settings it is skipped (and logged), so a
  // starter without Twilio still emails and pushes.
  if (!provider && row.channel === "sms") return { kind: "suppressed", reason: SMS_NOT_CONFIGURED }
  // Fail closed: an eligible email or push with no configured provider is
  // never sent and never silently dropped; it waits in the failure queue.
  if (!provider) return { kind: "failed", reason: "provider_not_configured" }

  if (row.event === "delivery_rescheduled") {
    // A failed/reclaimed old revision may become due after a newer move.
    // Check the authoritative booking immediately before contacting the
    // provider, even if capture was turned off for the newer move.
    const occurrence = /^((?:dbook_)[A-Za-z0-9]+):([1-9][0-9]{0,9})$/.exec(row.occurrence_id)
    if (!occurrence) return { kind: "failed", reason: "invalid_delivery_revision" }
    try {
      const { rows } = await deps.db.raw(
        `select "id" from "delivery_booking"
         where "id" = ? and "order_id" = ? and "schedule_revision" = ?
           and "status" = 'confirmed' and "deleted_at" is null`,
        [occurrence[1], row.subject_id, Number(occurrence[2])],
      )
      if (rows.length !== 1) return { kind: "suppressed", reason: "delivery_revision_superseded" }
    } catch (error) {
      const message = redactText(`delivery revision lookup failed: ${(error as Error).message}`)
      if (row.attempts >= maxAttempts) return { kind: "failed", reason: "attempts_exhausted", error: message }
      return { kind: "retry", reason: "delivery_revision_unavailable", error: message, delaySeconds: backoffSeconds(row.attempts, deps.random) }
    }
  }
  const message = renderMessage(row.event, row.channel, row.context ?? {}, { type: row.subject_type, id: row.subject_id }, deps.timeZone)
  const to = row.channel === "sms" ? recipient.verifiedPhone! : row.channel === "email" ? recipient.email! : recipient.pushTokens
  try {
    const { providerMessageId } = await provider.send({ deliveryId: row.id, to, ...message })
    return { kind: "sent", providerMessageId }
  } catch (error) {
    const providerError = error instanceof ProviderError ? error : new ProviderError("provider_error", false, String((error as Error)?.message ?? error))
    if (providerError.reason === "sms_stopped" && recipient.verifiedPhone) {
      // Twilio says the number opted out (error 21610): remember it here too.
      await setSmsStopped(deps.db, recipient.verifiedPhone, true)
    }
    if (providerError.permanent) return { kind: "failed", reason: providerError.reason, error: providerError.message }
    if (row.attempts >= maxAttempts) return { kind: "failed", reason: "attempts_exhausted", error: providerError.message }
    return { kind: "retry", reason: providerError.reason, error: providerError.message, delaySeconds: backoffSeconds(row.attempts, deps.random) }
  }
}

/** Claims up to `limit` due deliveries and sends each once. */
export async function dispatchDueNotifications(deps: DispatchDeps, limit = 25): Promise<DispatchSummary> {
  const summary: DispatchSummary = { claimed: 0, sent: 0, retried: 0, failed: 0, suppressed: 0, lostLease: 0 }
  const claimed = await claim(deps, limit)
  summary.claimed = claimed.length
  // One recipient lookup per notification in this batch, shared by its channels.
  const lookups = new Map<string, Promise<ChannelEligibilityInput>>()
  const directory: RecipientDirectory = {
    lookup(notification) {
      let pending = lookups.get(notification.id)
      if (!pending) {
        pending = deps.directory.lookup(notification)
        lookups.set(notification.id, pending)
        pending.catch(() => lookups.delete(notification.id))
      }
      return pending
    },
  }
  for (const row of claimed) {
    const startedAt = new Date()
    const outcome = await deliver({ ...deps, directory }, row)
    const kept = await complete(deps, row, outcome, startedAt)
    if (!kept) {
      summary.lostLease++
      deps.logger?.warn(`business-notifications: lost the lease on ${row.id} (${row.channel}); another worker owns it`)
      continue
    }
    if (outcome.kind === "sent") {
      summary.sent++
      // The receipt may have arrived before Medusa saved the acceptance id.
      if (row.channel === "email") {
        try {
          await applyResendReceipt(deps.db, row.id, outcome.providerMessageId)
        } catch {
          deps.logger?.warn("business-notifications: could not read a Resend delivery receipt")
        }
      }
    }
    else if (outcome.kind === "retry") summary.retried++
    else if (outcome.kind === "failed") summary.failed++
    else summary.suppressed++
    if (outcome.kind === "failed") deps.logger?.warn(`business-notifications: ${row.id} (${row.channel}) failed: ${outcome.reason}`)
    if (outcome.kind === "suppressed" && outcome.reason === SMS_NOT_CONFIGURED) {
      // One structured line per skipped SMS: ids only, never the number or the text.
      deps.logger?.info(JSON.stringify({ msg: "business-notifications: sms skipped", reason: SMS_NOT_CONFIGURED, delivery_id: row.id, event: row.event }))
    }
  }
  return summary
}

export type FailedDelivery = {
  id: string
  channel: NotificationChannel
  event: string
  subjectType: string
  subjectId: string
  attempts: number
  reason: string | null
  lastError: string | null
  updatedAt: string
}

/** The failure queue, newest first. Errors are already redacted. */
export async function listFailedDeliveries(db: OutboxConnection, limit = 50): Promise<FailedDelivery[]> {
  const { rows } = await db.raw(
    `select d.id, d.channel, n.event, n.subject_type, n.subject_id, d.attempts, d.reason, d.last_error, d.updated_at
     from ${DELIVERY_TABLE} d join ${NOTIFICATION_TABLE} n on n.id = d.notification_id
     where d.status = 'failed' order by d.updated_at desc limit ?`,
    [Math.min(Math.max(limit, 1), 200)],
  )
  return rows.map((r) => ({
    id: String(r.id),
    channel: r.channel as NotificationChannel,
    event: String(r.event),
    subjectType: String(r.subject_type),
    subjectId: String(r.subject_id),
    attempts: Number(r.attempts),
    reason: (r.reason as string | null) ?? null,
    lastError: (r.last_error as string | null) ?? null,
    updatedAt: new Date(r.updated_at as string).toISOString(),
  }))
}

/** Puts a failed delivery back in the queue with fresh attempts. Consent is checked again when it is sent. */
export async function requeueFailedDelivery(db: OutboxConnection, id: string): Promise<boolean> {
  const { rows } = await db.raw(
    `update ${DELIVERY_TABLE} set status = 'pending', attempts = 0, next_attempt_at = now(), reason = null, last_error = null, updated_at = now()
     where id = ? and status = 'failed'
       and coalesce(reason, '') not in ('resend_bounced', 'resend_complained', 'resend_suppressed') returning id`,
    [id],
  )
  return rows.length === 1
}
