import type { MedusaContainer } from "@medusajs/framework/types"

import { squareSyncDb, squareTokenBroker } from "../../square-sync"
import type { FetchLike, SquareTokenSource } from "./api"
import { SquareAccessError, SquareApiError } from "./api"
import { parseSquareBookingWebhook } from "./booking-webhook"
import type { previewSquareBookingCalendar } from "./booking-calendar-preview"
import { createSquareBusinessApi } from "./business-api"
import type { SyncDb } from "./sql"

type Scope = Parameters<typeof previewSquareBookingCalendar>[0]["scope"]
type Container = Pick<MedusaContainer, "resolve" | "hasRegistration">

async function loadAuthorizedHint(db: SyncDb, scope: Scope, actorId: string, eventId: string) {
  const rows = await db.query<{ payload: unknown }>(
    `SELECT e.payload FROM square_inbox_event e
     JOIN square_binding b ON b.id = e.binding_id AND b.merchant_id = e.merchant_id
       AND b.state = 'active' AND b.environment = 'sandbox' AND b.deleted_at IS NULL
     JOIN square_location_map l ON l.binding_id = b.id AND l.square_location_id = $4 AND l.deleted_at IS NULL
     JOIN square_pos_staff s ON s.organization_id = b.organization_id AND s.user_id = $5
       AND s.role = 'manager' AND s.deleted_at IS NULL
     WHERE e.event_id = $1 AND b.id = $2 AND b.merchant_id = $3 AND e.deleted_at IS NULL
       AND e.event_type IN ('booking.created', 'booking.updated') AND e.status = 'ignored'
       AND e.status_reason = 'booking_projection_disabled' AND e.payload->>'location_id' = $4
       AND e.occurred_at >= b.connected_at AND e.occurred_at >= l.created_at`,
    [eventId, scope.bindingId, scope.merchantId, scope.locationId, actorId]
  )
  if (rows.length !== 1) return null
  const event = parseSquareBookingWebhook(JSON.stringify(rows[0]!.payload))
  if (!event || event.merchant_id !== scope.merchantId || event.location_id !== scope.locationId || event.event_id !== eventId) return null
  return event
}

/**
 * Internal-only input for the preview. Scope IDs and actor come from a
 * trusted session, never a browser booking ID. The signed inbox row selects
 * the provider record. No connection data, writes or raw providers escape.
 */
export async function readScopedBookingCalendarSnapshot(
  db: SyncDb,
  input: { enabled: boolean; scope: Scope; actorId: string; eventId: string },
  dependencies: { getAccessToken: SquareTokenSource; fetch?: FetchLike },
) {
  if (!input.enabled || input.scope.environment !== "sandbox") return null
  const { scope, actorId, eventId } = input
  if (![scope.bindingId, scope.merchantId, scope.locationId, actorId, eventId].every((value) => typeof value === "string" && /^[A-Za-z0-9_-]{1,192}$/.test(value))) return null
  const event = await loadAuthorizedHint(db, scope, actorId, eventId)
  if (!event) return null
  const booking = event.data.object.booking
  const hint = { scope, bookingId: booking.id, version: booking.version, status: booking.status }
  const api = createSquareBusinessApi(dependencies)
  const record = await api.readBookingCalendarSnapshot(scope.merchantId, { bookingId: booking.id, locationId: scope.locationId, version: booking.version })
  if (record.version === hint.version && record.status !== hint.status) {
    throw new SquareApiError(409, "BOOKING_READBACK_CONFLICT")
  }
  // The network await is a privilege boundary: refuse a removed location,
  // disconnected merchant, revoked manager or changed intake row.
  const current = await loadAuthorizedHint(db, scope, actorId, eventId)
  if (!current || JSON.stringify(current) !== JSON.stringify(event)) return null
  return { hint, snapshot: { scope, ...record } }
}

export function readBookingCalendarPreviewSource(container: Container, input: { scope: Scope; actorId: string; eventId: string }) {
  if (process.env.SQUARE_SANDBOX_BOOKING_CALENDAR_PREVIEW !== "1") return Promise.resolve(null)
  return readScopedBookingCalendarSnapshot(squareSyncDb(container), { ...input, enabled: true }, {
    async getAccessToken(merchantId, scopes) {
      const broker = squareTokenBroker(container)
      if (!broker) throw new SquareAccessError("not_connected")
      return broker.token(merchantId, scopes)
    },
  })
}
