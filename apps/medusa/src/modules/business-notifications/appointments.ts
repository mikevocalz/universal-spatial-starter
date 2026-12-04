// Appointment notifications: the producer for the appointment events in
// ./events.ts. Consultations live in Payload, which writes one
// `scheduling-events` row per booking, move, cancel and reopen in the same
// transaction as the slot change (packages/payload/src/collections/
// SchedulingEvents.ts). This relay reads the rows Payload has not handed over
// yet, enqueues each into this outbox, and only then stamps `dispatchedAt` on
// the Payload row. A crash between the two re-reads the row next run; the
// enqueue is keyed on the row's occurrence key, so the repeat is a no-op.
import { BETTER_AUTH_USER_KEY } from "../../identity/session"
import type { AppointmentEvent } from "./events"
import { enqueueNotification, type OutboxConnection } from "./outbox"

export const SCHEDULING_EVENTS = "scheduling-events"

/** A `scheduling-events` row as Payload's REST API returns it at depth 0. */
export type SchedulingEventRow = {
  id: number | string
  occurrenceKey?: unknown
  type?: unknown
  slot?: unknown
  customer?: unknown
  startsAt?: unknown
  previousStartsAt?: unknown
}

/** The part of the Payload module the relay uses (src/modules/payload/service.ts). */
export type SchedulingEventSource = {
  isConfigured(): boolean
  find(collection: string, options: Record<string, unknown>): Promise<{ docs: SchedulingEventRow[] }>
  update(collection: string, id: number | string, data: Record<string, unknown>): Promise<unknown>
}

/** Finds the Medusa customer signed in as this Better Auth (Payload) user. */
export type CustomerByUser = (betterAuthUserId: string) => Promise<string | undefined>

/**
 * The customer message for a Payload transition. `appointment.reopened`
 * means the time is free again; nobody is told, so it has none.
 */
export function appointmentNotificationEvent(type: unknown): AppointmentEvent | undefined {
  switch (type) {
    case "appointment.booked":
      return "appointment_booked"
    case "appointment.moved":
      return "appointment_moved"
    case "appointment.cancelled":
      return "appointment_cancelled"
    default:
      return undefined
  }
}

const relId = (value: unknown): string | undefined => {
  if (typeof value === "number" || (typeof value === "string" && value !== "")) return String(value)
  if (value !== null && typeof value === "object" && "id" in value) return relId((value as { id: unknown }).id)
  return undefined
}
const iso = (value: unknown): string | undefined => (typeof value === "string" && !Number.isNaN(Date.parse(value)) ? value : undefined)

/**
 * The Customer Module's filters do not reach into `metadata`
 * (https://docs.medusajs.com/resources/troubleshooting/query/metadata-filtering),
 * so this reads Medusa's `customer` table directly, on the same connection.
 */
export function customerByBetterAuthUser(db: OutboxConnection): CustomerByUser {
  return async (userId) => {
    const { rows } = await db.raw(
      `select id from customer where metadata->>'${BETTER_AUTH_USER_KEY}' = ? and deleted_at is null and has_account = true limit 2`,
      [userId],
    )
    // Two accounts for one sign-in would be a data fault; tell neither.
    return rows.length === 1 && typeof rows[0]?.id === "string" ? rows[0].id : undefined
  }
}

export type RelaySummary = { read: number; enqueued: number; skipped: number; failed: number }

/**
 * Moves up to `limit` undispatched Payload scheduling events into the outbox,
 * oldest first. A row that fails stays undispatched and is tried next run;
 * the others still go through.
 */
export async function relayAppointmentEvents(
  deps: { source: SchedulingEventSource; db: OutboxConnection; customerFor: CustomerByUser; warn(message: string): void },
  limit = 50,
): Promise<RelaySummary> {
  const summary: RelaySummary = { read: 0, enqueued: 0, skipped: 0, failed: 0 }
  if (!deps.source.isConfigured()) return summary
  const { docs } = await deps.source.find(SCHEDULING_EVENTS, {
    where: { dispatchedAt: { exists: false } },
    sort: "createdAt",
    limit,
    depth: 0,
  })
  for (const row of docs) {
    summary.read++
    try {
      const event = appointmentNotificationEvent(row.type)
      const slot = relId(row.slot)
      const occurrence = typeof row.occurrenceKey === "string" ? row.occurrenceKey : undefined
      if (event && slot && occurrence) {
        const user = relId(row.customer)
        await enqueueNotification(deps.db, {
          event,
          subjectId: `consultation_${slot}`,
          occurrenceId: occurrence,
          customerId: user === undefined ? null : ((await deps.customerFor(user)) ?? null),
          context: { startsAt: iso(row.startsAt), previousStartsAt: iso(row.previousStartsAt) },
        })
        summary.enqueued++
      } else {
        summary.skipped++
      }
      await deps.source.update(SCHEDULING_EVENTS, row.id, { dispatchedAt: new Date().toISOString() })
    } catch (error) {
      summary.failed++
      deps.warn(`business-notifications: scheduling event ${String(row.id)} was not relayed: ${(error as Error).message}`)
    }
  }
  return summary
}
