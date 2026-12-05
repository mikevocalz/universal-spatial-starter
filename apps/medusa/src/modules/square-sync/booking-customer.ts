import type { SyncDb } from "./sql"

type BookingCustomerScope = {
  /** From authenticated server-side manager and location resolution, never the booking body. */
  actorId: string
  bindingId: string
  merchantId: string
  locationId: string
}

/**
 * Looks up an explicitly consented customer for Sandbox booking creation.
 * The order-sync email match is intentionally not consulted. There is no issuer,
 * public reader, or booking write route yet; only the future verified enrollment
 * flow may populate these proof columns. Callers must recheck before writing.
 */
export async function findSquareBookingCustomer(db: SyncDb, scope: BookingCustomerScope, medusaCustomerId: string): Promise<string | null> {
  const rows = await db.query<{ square_customer_id: string }>(
    `SELECT m.square_customer_id
     FROM square_customer_map m
     JOIN square_binding b ON b.id = m.binding_id
       AND b.environment = 'sandbox' AND b.state = 'active' AND b.deleted_at IS NULL
     JOIN square_location_map l ON l.binding_id = b.id
       AND l.square_location_id = $3 AND l.deleted_at IS NULL
     JOIN square_pos_staff s ON s.organization_id = b.organization_id
       AND s.user_id = $4 AND s.role = 'manager' AND s.deleted_at IS NULL
     JOIN customer c ON c.id = m.booking_customer_id AND c.deleted_at IS NULL
     WHERE b.id = $1 AND b.merchant_id = $2 AND m.booking_customer_id = $5
       AND m.deleted_at IS NULL AND NOT m.square_deleted
       AND m.booking_consent_ref IS NOT NULL AND m.booking_consent_expires_at > now()`,
    [scope.bindingId, scope.merchantId, scope.locationId, scope.actorId, medusaCustomerId]
  )
  // Fail closed even if an invalid database state exposes ambiguous rows.
  return rows.length === 1 ? rows[0]!.square_customer_id : null
}
