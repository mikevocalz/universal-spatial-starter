// The transactional notification outbox: the one way any producer (orders,
// fulfilment, appointments, delivery, kitchen, loyalty) asks for a customer
// message. Tables: src/infra/postgres/schema.ts, migration 2.
//
// Contract for producers:
// - Call `enqueueNotification` with the Knex connection or transaction that
//   writes your own change. Then the request and your change commit or roll
//   back together; a rolled-back producer never notifies.
// - `occurrenceId` names this happening of the event and must be stable
//   across retries and replays (an order id, a fulfilment id, a booking
//   revision), never a fresh UUID. The same (event, subject, occurrence) is
//   one notification however many times it is enqueued.
// - Pass no contact details or message text. The dispatcher resolves the
//   recipient and checks consent per channel when it sends
//   (./dispatcher.ts), because consent can change after you enqueue.
import { randomBytes } from "node:crypto"

import { INFRA_SCHEMA } from "../../infra/postgres/config"
import { isNotificationEvent, NOTIFICATION_CHANNELS, subjectTypeOf, type NotificationChannel, type NotificationEvent } from "./events"

const S = INFRA_SCHEMA
export const NOTIFICATION_TABLE = `${S}.business_notification`
export const DELIVERY_TABLE = `${S}.business_notification_delivery`
export const ATTEMPT_TABLE = `${S}.business_notification_attempt`
export const PREFERENCE_TABLE = `${S}.business_notification_preference`
export const SMS_STOP_TABLE = `${S}.business_notification_sms_stop`
export const RESEND_RECEIPT_TABLE = `${S}.business_notification_resend_receipt`
export const WEBHOOK_EVENT_TABLE = `${S}.business_notification_webhook_event`

/** The Knex subset Medusa's PG connection and its transactions both expose. */
export type OutboxConnection = {
  raw(sql: string, bindings?: readonly unknown[]): PromiseLike<{ rows: Record<string, unknown>[] }>
}

/**
 * Template references only. Every key is optional and none may hold contact
 * details or free text: the outbox is retained longer than any send.
 */
export type NotificationContext = {
  /** The order's customer-facing number. */
  displayId?: string | number
  /** ISO time of the appointment, or its new time when moved. */
  startsAt?: string
  /** ISO time the appointment had before a move. */
  previousStartsAt?: string
  /** End of a delivery window, and its IANA time zone for rendering. */
  endsAt?: string
  timeZone?: string
}

export type EnqueueNotificationInput = {
  event: NotificationEvent
  /** The order id (`order_…`) or appointment id the event is about. */
  subjectId: string
  /** Stable id of this occurrence; see the file comment. */
  occurrenceId: string
  /** The Medusa customer whose preferences apply. Omit for a guest order (email only). */
  customerId?: string | null
  context?: NotificationContext
  /** Channels to consider. Default: every channel; consent still decides. */
  channels?: readonly NotificationChannel[]
}

export type EnqueueResult = { id: string; created: boolean }

const ID = /^[A-Za-z0-9_:.-]{1,128}$/
const CONTEXT_KEYS = new Set(["displayId", "startsAt", "previousStartsAt", "endsAt", "timeZone"])

export function notificationCaptureEnabled(env: { [name: string]: string | undefined }): boolean {
  return env.BUSINESS_NOTIFICATION_CAPTURE_ENABLED === "true"
}
/** @deprecated Use {@link notificationCaptureEnabled}. */
export const orderNotificationCaptureEnabled = notificationCaptureEnabled

export function newId(prefix: string): string {
  return `${prefix}_${randomBytes(12).toString("hex")}`
}

function validContext(context: NotificationContext | undefined): NotificationContext {
  const clean: NotificationContext = {}
  for (const [key, value] of Object.entries(context ?? {})) {
    if (!CONTEXT_KEYS.has(key)) throw new Error(`Notification context key "${key}" is not allowed`)
    if (value === undefined) continue
    if (key === "displayId") {
      if (!(typeof value === "number" && Number.isInteger(value)) && !(typeof value === "string" && ID.test(value))) {
        throw new Error("Notification displayId must be an integer or a short id")
      }
      clean.displayId = value as string | number
    } else if (key === "timeZone") {
      if (typeof value !== "string" || !/^[A-Za-z0-9_+/-]{1,64}$/.test(value)) {
        throw new Error("Notification timeZone must be a supported time zone")
      }
      clean.timeZone = new Intl.DateTimeFormat("en-US", { timeZone: value }).resolvedOptions().timeZone
    } else {
      if (typeof value !== "string" || Number.isNaN(Date.parse(value)) || value.length > 40) {
        throw new Error(`Notification ${key} must be an ISO date-time`)
      }
      clean[key as "startsAt" | "previousStartsAt" | "endsAt"] = new Date(value).toISOString()
    }
  }
  return clean
}

/**
 * Records that `event` happened to `subjectId`, once, with one pending
 * delivery per channel. Returns the notification id and whether this call
 * created it (false: the occurrence was already enqueued, nothing changed).
 * Throws on an invalid input; never sends.
 */
export async function enqueueNotification(db: OutboxConnection, input: EnqueueNotificationInput): Promise<EnqueueResult> {
  if (!isNotificationEvent(input.event)) throw new Error("Unknown notification event")
  for (const value of [input.subjectId, input.occurrenceId]) {
    if (typeof value !== "string" || !ID.test(value)) throw new Error("Notification subject and occurrence ids must be short non-empty ids")
  }
  if (input.customerId != null && (typeof input.customerId !== "string" || !/^cus_[A-Za-z0-9]{1,64}$/.test(input.customerId))) {
    throw new Error("Notification customerId must be a Medusa customer id")
  }
  const channels = [...new Set(input.channels ?? NOTIFICATION_CHANNELS)]
  if (channels.length === 0 || channels.some((c) => !NOTIFICATION_CHANNELS.includes(c))) throw new Error("Unknown notification channel")
  const context = validContext(input.context)
  const subjectType = subjectTypeOf(input.event)
  if (subjectType === "order" && !/^order_[A-Za-z0-9]{1,128}$/.test(input.subjectId)) throw new Error("Order notifications need a Medusa order id")

  const id = newId("bnot")
  const deliveries = channels.map((channel) => [newId("bndl"), channel] as const)
  // One statement: the notification and its deliveries are inserted together
  // or not at all, even when the caller passes no transaction.
  const { rows } = await db.raw(
    `with inserted as (
       insert into ${NOTIFICATION_TABLE} (id, event, subject_type, subject_id, occurrence_id, customer_id, context)
       values (?, ?, ?, ?, ?, ?, ?::jsonb)
       on conflict (event, subject_type, subject_id, occurrence_id) do nothing
       returning id
     ), deliveries as (
       insert into ${DELIVERY_TABLE} (id, notification_id, channel)
       select d.id, inserted.id, d.channel
       from inserted, (values ${deliveries.map(() => "(?, ?)").join(", ")}) as d(id, channel)
       returning notification_id
     )
     select id, true as created from inserted
     union all
     select id, false as created from ${NOTIFICATION_TABLE}
     where event = ? and subject_type = ? and subject_id = ? and occurrence_id = ? and not exists (select 1 from inserted)`,
    [
      id,
      input.event,
      subjectType,
      input.subjectId,
      input.occurrenceId,
      input.customerId ?? null,
      JSON.stringify(context),
      ...deliveries.flat(),
      input.event,
      subjectType,
      input.subjectId,
      input.occurrenceId,
    ],
  )
  const row = rows[0]
  // A concurrent enqueue of the same occurrence that had not committed yet:
  // ours waited on the unique index, then saw it commit, but the select
  // above ran on a snapshot taken before it. Ask once more.
  if (!row) {
    const again = await db.raw(
      `select id from ${NOTIFICATION_TABLE} where event = ? and subject_type = ? and subject_id = ? and occurrence_id = ?`,
      [input.event, subjectType, input.subjectId, input.occurrenceId],
    )
    if (!again.rows[0]) throw new Error("Notification enqueue lost its row")
    return { id: String(again.rows[0].id), created: false }
  }
  return { id: String(row.id), created: row.created === true }
}

/** The accepted occurrence of a Medusa order: the order id is its occurrence. */
export function recordOrderAccepted(db: OutboxConnection, input: { orderId: string; customerId?: string | null; displayId?: string | number }) {
  return enqueueNotification(db, {
    event: "order_accepted",
    subjectId: input.orderId,
    occurrenceId: input.orderId,
    customerId: input.customerId ?? null,
    context: input.displayId === undefined ? {} : { displayId: input.displayId },
  })
}
