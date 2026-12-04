// Ticket delivery: the hand-off point for the transactional messaging work.
//
// attachOrder (capacity.ts) writes one ticketing_delivery row per paid sale
// in the same transaction that issues the credentials, so a delivery is never
// lost between "paid" and "sent". dispatchTicketDeliveries builds each
// message (QR payloads are re-signed from the credential rows, never stored)
// and gives it to a TicketDeliverySender.
//
// Main has no transactional email path in Medusa yet. The messaging work
// (business-notifications outbox) registers a sender under
// TICKET_DELIVERY_SENDER; until it does, deliveries stay pending and the
// dispatch job reports how many are waiting.
import { signCredential, type CredentialKeys } from "./credentials"
import { int, nullableText, text, type Sql, type SqlDatabase } from "./sql"

/** Container key the messaging module registers its sender under. */
export const TICKET_DELIVERY_SENDER = "ticketDeliverySender"

export type DeliveredTicket = {
  credentialId: string
  qrPayload: string
  eventTitle: string
  startsAt: string
  ticketTypeName: string
  admits: number
  seat: { row: string; number: string } | null
}

export type TicketDeliveryMessage = {
  deliveryId: string
  businessId: string
  orderId: string
  email: string
  tickets: DeliveredTicket[]
}

export interface TicketDeliverySender {
  send(message: TicketDeliveryMessage): Promise<void>
}

export async function deliveryMessage(db: Sql, keys: CredentialKeys, deliveryId: string): Promise<TicketDeliveryMessage | null> {
  const { rows } = await db.raw(`select id, business_id, hold_id, order_id, email from ticketing_delivery where id = ?`, [deliveryId])
  const delivery = rows[0]
  if (!delivery) return null
  const email = nullableText(delivery, "email")
  if (!email) return null
  const tickets = await db.raw(
    `select c.id, c.session_id, c.admits, e.title, s.starts_at, t.name as type_name, seat.row_label, seat.seat_number
       from ticketing_credential c
       join ticketing_reservation r on r.id = c.reservation_id
       join ticketing_ticket_type t on t.id = r.ticket_type_id
       join ticketing_session s on s.id = c.session_id
       join ticketing_event e on e.id = s.event_id
       left join ticketing_seat seat on seat.id = r.seat_id
      where r.hold_id = ? and c.status = 'active'
      order by c.created_at, c.id`,
    [text(delivery, "hold_id")],
  )
  const businessId = text(delivery, "business_id")
  return {
    deliveryId: text(delivery, "id"),
    businessId,
    orderId: text(delivery, "order_id"),
    email,
    tickets: tickets.rows.map((row) => {
      const startsAt = row.starts_at instanceof Date ? row.starts_at.toISOString() : text(row, "starts_at")
      const seatRow = nullableText(row, "row_label")
      const seatNumber = nullableText(row, "seat_number")
      return {
        credentialId: text(row, "id"),
        qrPayload: signCredential(keys, { credentialId: text(row, "id"), sessionId: text(row, "session_id"), businessId }),
        eventTitle: text(row, "title"),
        startsAt,
        ticketTypeName: text(row, "type_name"),
        admits: int(row, "admits"),
        seat: seatRow && seatNumber ? { row: seatRow, number: seatNumber } : null,
      }
    }),
  }
}

export type DispatchResult = { sent: number; failed: number; waiting: number }

const MAX_ATTEMPTS = 8

/**
 * Sends pending deliveries. Each row is claimed with FOR UPDATE SKIP LOCKED,
 * so two workers never send the same one. Without a sender nothing is
 * claimed and the pending count comes back as `waiting`.
 */
export async function dispatchTicketDeliveries(db: SqlDatabase, keys: CredentialKeys, sender: TicketDeliverySender | null, limit = 25): Promise<DispatchResult> {
  if (!sender) {
    const { rows } = await db.raw(`select count(*)::int as n from ticketing_delivery where status = 'pending'`)
    return { sent: 0, failed: 0, waiting: rows[0] ? int(rows[0], "n") : 0 }
  }
  const result: DispatchResult = { sent: 0, failed: 0, waiting: 0 }
  const { rows } = await db.raw(`select id from ticketing_delivery where status = 'pending' order by created_at limit ?`, [limit])
  const ids = rows.map((row) => text(row, "id"))
  if (!ids.length) return result
  for (const id of ids) {
    await db.transaction(async (trx) => {
      const claimed = await trx.raw(
        `select id, attempts from ticketing_delivery where id = ? and status = 'pending' for update skip locked`,
        [id],
      )
      if (!claimed.rows[0]) return
      const attempts = int(claimed.rows[0], "attempts") + 1
      const message = await deliveryMessage(trx, keys, id)
      if (!message) {
        await trx.raw(`update ticketing_delivery set status = 'failed', attempts = ?, last_error = 'no email address', updated_at = now() where id = ?`, [attempts, id])
        result.failed++
        return
      }
      try {
        await sender.send(message)
        await trx.raw(`update ticketing_delivery set status = 'sent', attempts = ?, sent_at = now(), last_error = null, updated_at = now() where id = ?`, [attempts, id])
        result.sent++
      } catch (error) {
        const failed = attempts >= MAX_ATTEMPTS
        await trx.raw(`update ticketing_delivery set status = ?, attempts = ?, last_error = ?, updated_at = now() where id = ?`, [
          failed ? "failed" : "pending",
          attempts,
          error instanceof Error ? error.message.slice(0, 200) : "send failed",
          id,
        ])
        if (failed) result.failed++
      }
    })
  }
  return result
}
