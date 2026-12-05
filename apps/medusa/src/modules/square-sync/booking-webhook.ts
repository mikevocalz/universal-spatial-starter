import { z } from "@medusajs/framework/zod"
import { newId, type SyncDb } from "./sql"

// Square API 2026-11-18: only the fields needed to reconcile a booking later.
// Customer IDs/notes, seller notes and appointment segments are never retained.
const id = z.string().regex(/^[A-Za-z0-9_-]{1,192}$/)
const event = z.object({
  merchant_id: id,
  location_id: id,
  event_id: id,
  type: z.enum(["booking.created", "booking.updated"]),
  created_at: z.string().datetime({ offset: true }),
  data: z.object({
    type: z.literal("booking"),
    object: z.object({
      booking: z.object({
        id,
        location_id: id,
        version: z.number().int().min(0).max(2_147_483_647),
        status: z.enum(["PENDING", "CANCELLED_BY_CUSTOMER", "CANCELLED_BY_SELLER", "DECLINED", "ACCEPTED", "NO_SHOW"]),
      }),
    }),
  }),
})

export function parseSquareBookingWebhook(raw: string) {
  try {
    const parsed = event.safeParse(JSON.parse(raw))
    if (!parsed.success) return null
    const valid = parsed.data
    return valid.location_id === valid.data.object.booking.location_id ? valid : null
  } catch {
    return null
  }
}

type BookingEvent = NonNullable<ReturnType<typeof parseSquareBookingWebhook>>

/** Receive only from the verified raw-body handler. Never reconcile or mutate a calendar here. */
export async function receiveBookingEvent(db: SyncDb, event: BookingEvent) {
  const [row] = await db.query<{ inserted: boolean }>(
    `WITH scope AS (
       SELECT b.id
       FROM square_binding b
       JOIN square_location_map l ON l.binding_id = b.id AND l.deleted_at IS NULL
       WHERE b.merchant_id = $2 AND b.environment = 'sandbox' AND b.state = 'active' AND b.deleted_at IS NULL
         AND l.square_location_id = $7 AND b.connected_at <= $5 AND l.created_at <= $5
       FOR SHARE OF b, l
     )
     INSERT INTO square_inbox_event (id, binding_id, merchant_id, event_id, event_type, occurred_at, payload, status, status_reason, attempts, duplicate_count)
     SELECT $1, scope.id, $2, $3, $4, $5, $6::jsonb, 'ignored', 'booking_projection_disabled', 0, 0 FROM scope
     ON CONFLICT (merchant_id, event_id) WHERE deleted_at IS NULL
     DO UPDATE SET duplicate_count = square_inbox_event.duplicate_count + 1, updated_at = now()
     WHERE square_inbox_event.binding_id = EXCLUDED.binding_id AND square_inbox_event.payload = EXCLUDED.payload
     RETURNING (xmax = 0) AS inserted`,
    [newId("sqin"), event.merchant_id, event.event_id, event.type, new Date(event.created_at), JSON.stringify(event), event.location_id]
  )
  return row ? { duplicate: !row.inserted, ignored: false } : { duplicate: false, ignored: true }
}
