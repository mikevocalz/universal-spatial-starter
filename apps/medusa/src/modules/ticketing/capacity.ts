// Capacity, holds and the sale of tickets, in Postgres.
//
// Every write that can change what is left of a session takes the session
// row with SELECT ... FOR UPDATE first, then counts live reservations and
// writes in the same transaction. Two sales of the last place therefore run
// one after the other, and the second one sees the first. A partial unique
// index on (session_id, seat_id) for live reservations backs this up for
// reserved seats (migrations/Migration20261204030000.ts).
//
// A reservation counts against capacity when it is sold, when it was
// refunded without being restocked, or when it is held by a hold that has
// not lapsed. A lapsed hold stops counting at its expiry, before the sweep
// job marks it, so a late sweep never blocks a sale.
//
// Online carts and the box office call the same functions, so both channels
// sell from one count. The Medusa product variants behind ticket types do
// not manage inventory, and nothing is counted in Square.
import { MedusaError, generateEntityId } from "@medusajs/framework/utils"

import { date, int, nullableDate, nullableText, placeholders, text, type Sql, type SqlDatabase } from "./sql"

export type Channel = "online" | "box_office"
export type HoldStatus = "held" | "confirmed" | "released" | "expired"

export type TicketRequest = {
  ticketTypeId: string
  quantity: number
  /** Required for a reserved section, one per ticket; absent for general admission. */
  seatIds?: string[]
}

export type PriceList = ReadonlyMap<string, { unitAmountMinor: number; currencyCode: string }>

/** Parking, coat check, merchandise or food sold with the tickets: an ordinary Medusa variant, priced by the server. */
export type AddOnLine = { variantId: string; quantity: number; unitAmountMinor: number }

export type HoldInput = {
  businessId: string
  sessionId: string
  channel: Channel
  tickets: TicketRequest[]
  /** Server-side prices per ticket type, from Medusa's Pricing Module. */
  prices: PriceList
  holdSeconds: number
  cartId?: string | null
  staffUserId?: string | null
  stockLocationId?: string | null
  email?: string | null
  /** For an upgrade: the sold reservation the single new ticket replaces. */
  upgradeOfReservationId?: string | null
  /** Box office only: add-ons paid together with the tickets. Online, add-ons are ordinary cart lines. */
  addOns?: AddOnLine[]
  /** A promoter of this business credited with the sale. */
  promoterId?: string | null
  now?: Date
}

export type HoldTicket = {
  id: string
  ticketTypeId: string
  seatId: string | null
  people: number
  unitAmountMinor: number
  status: "held" | "sold" | "released" | "refunded"
  upgradeOfReservationId: string | null
}

export type Hold = {
  id: string
  businessId: string
  sessionId: string
  channel: Channel
  status: HoldStatus
  expiresAt: Date
  cartId: string | null
  orderId: string | null
  staffUserId: string | null
  stockLocationId: string | null
  currencyCode: string
  amountMinor: number
  email: string | null
  promoterId: string | null
  createdAt: Date
  addOns: AddOnLine[]
  tickets: HoldTicket[]
}

export const MAX_TICKETS_PER_HOLD = 20

const notFound = (what: string) => new MedusaError(MedusaError.Types.NOT_FOUND, `${what} was not found.`)

/** A MedusaError with a domain `code` (packages/commerce/ticketing/contract.ts, TicketingErrorCode). */
export function ticketingError(type: string, code: string, message: string): MedusaError {
  return new MedusaError(type, message, code)
}

type SessionRow = { id: string; capacity: number; status: string; startsAt: Date; salesCloseAt: Date | null }

type TypeRow = {
  id: string
  sectionId: string
  sectionKind: "general_admission" | "reserved"
  sectionCapacity: number
  admits: number
  allotment: number
  refundPolicy: "restock" | "no_restock" | "non_refundable"
  upgradeTo: string[]
}

async function lockSession(trx: Sql, businessId: string, sessionId: string): Promise<SessionRow> {
  const { rows } = await trx.raw(
    `select id, capacity, status, starts_at, sales_close_at from ticketing_session
      where id = ? and business_id = ? and deleted_at is null
      for update`,
    [sessionId, businessId],
  )
  const row = rows[0]
  // Another business's session answers exactly like a missing one.
  if (!row) throw notFound("This session")
  return {
    id: text(row, "id"),
    capacity: int(row, "capacity"),
    status: text(row, "status"),
    startsAt: date(row, "starts_at"),
    salesCloseAt: nullableDate(row, "sales_close_at"),
  }
}

/** upgrade_to is stored as { ids: [...] } (a DML json column holds an object). */
export function upgradeList(value: unknown): string[] {
  if (value === null || value === undefined) return []
  const parsed: unknown = typeof value === "string" ? JSON.parse(value) : value
  const ids: unknown = typeof parsed === "object" && parsed !== null && "ids" in parsed ? parsed.ids : parsed
  return Array.isArray(ids) ? ids.filter((v): v is string => typeof v === "string") : []
}

async function ticketTypes(trx: Sql, businessId: string, sessionId: string, ids: string[]): Promise<Map<string, TypeRow>> {
  const { rows } = await trx.raw(
    `select t.id, t.section_id, t.admits, t.allotment, t.refund_policy, t.upgrade_to, s.kind as section_kind, s.capacity as section_capacity
       from ticketing_ticket_type t join ticketing_section s on s.id = t.section_id
      where t.id in (${placeholders(ids)}) and t.session_id = ? and t.business_id = ? and t.deleted_at is null`,
    [...ids, sessionId, businessId],
  )
  const types = new Map<string, TypeRow>()
  for (const row of rows) {
    types.set(text(row, "id"), {
      id: text(row, "id"),
      sectionId: text(row, "section_id"),
      sectionKind: text(row, "section_kind") === "reserved" ? "reserved" : "general_admission",
      sectionCapacity: int(row, "section_capacity"),
      admits: int(row, "admits"),
      allotment: int(row, "allotment"),
      refundPolicy: refundPolicy(text(row, "refund_policy")),
      upgradeTo: upgradeList(row.upgrade_to),
    })
  }
  return types
}

function refundPolicy(value: string): TypeRow["refundPolicy"] {
  if (value === "restock" || value === "no_restock" || value === "non_refundable") return value
  throw new Error(`Unknown refund policy ${value}`)
}

/** The SQL condition for a reservation that takes a place, with `?` bound to now. */
const LIVE = `(r.status = 'sold' or (r.status = 'refunded' and not r.restocked) or (r.status = 'held' and h.status in ('held', 'confirmed') and (h.status = 'confirmed' or h.expires_at > ?)))`

type Usage = { byType: Map<string, number>; bySection: Map<string, number>; total: number }

async function usage(trx: Sql, sessionId: string, now: Date, excludeHoldId?: string): Promise<Usage> {
  const { rows } = await trx.raw(
    `select r.ticket_type_id, t.section_id, sum(r.people)::int as people
       from ticketing_reservation r
       join ticketing_hold h on h.id = r.hold_id
       join ticketing_ticket_type t on t.id = r.ticket_type_id
      where r.session_id = ? and r.deleted_at is null and ${LIVE} and h.id <> ?
      group by r.ticket_type_id, t.section_id`,
    [sessionId, now, excludeHoldId ?? ""],
  )
  const result: Usage = { byType: new Map(), bySection: new Map(), total: 0 }
  for (const row of rows) {
    const people = int(row, "people")
    result.byType.set(text(row, "ticket_type_id"), people)
    const section = text(row, "section_id")
    result.bySection.set(section, (result.bySection.get(section) ?? 0) + people)
    result.total += people
  }
  return result
}

async function takenSeats(trx: Sql, sessionId: string, seatIds: string[], now: Date, excludeHoldId?: string): Promise<Set<string>> {
  if (!seatIds.length) return new Set()
  const { rows } = await trx.raw(
    `select r.seat_id from ticketing_reservation r join ticketing_hold h on h.id = r.hold_id
      where r.session_id = ? and r.seat_id in (${placeholders(seatIds)}) and r.deleted_at is null and ${LIVE} and h.id <> ?`,
    [sessionId, ...seatIds, now, excludeHoldId ?? ""],
  )
  return new Set(rows.map((row) => text(row, "seat_id")))
}

/**
 * Marks this session's lapsed holds expired and their reservations released,
 * so the partial unique seat index only ever sees live rows. Runs under the
 * session lock.
 */
async function expireLapsed(trx: Sql, sessionId: string, now: Date): Promise<void> {
  const { rows } = await trx.raw(
    `update ticketing_hold set status = 'expired', updated_at = now()
      where session_id = ? and status = 'held' and expires_at <= ? and deleted_at is null
      returning id`,
    [sessionId, now],
  )
  const ids = rows.map((row) => text(row, "id"))
  if (ids.length) {
    await trx.raw(
      `update ticketing_reservation set status = 'released', updated_at = now()
        where hold_id in (${placeholders(ids)}) and status = 'held'`,
      ids,
    )
  }
}

type Planned = { ticketTypeId: string; seatId: string | null; people: number; unitAmountMinor: number; sectionId: string }

function plan(request: TicketRequest[], types: Map<string, TypeRow>, prices: PriceList): { tickets: Planned[]; currencyCode: string } {
  const tickets: Planned[] = []
  let currencyCode: string | null = null
  for (const item of request) {
    if (!Number.isSafeInteger(item.quantity) || item.quantity < 1) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Choose at least one ticket.")
    }
    const type = types.get(item.ticketTypeId)
    if (!type) throw notFound("This ticket type")
    const price = prices.get(item.ticketTypeId)
    if (!price) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This ticket type has no price in this region yet.")
    if (currencyCode && currencyCode !== price.currencyCode) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Tickets in one sale must share a currency.")
    }
    currencyCode = price.currencyCode
    const seats = item.seatIds ?? []
    if (type.sectionKind === "reserved") {
      if (seats.length !== item.quantity || new Set(seats).size !== seats.length) {
        throw new MedusaError(MedusaError.Types.INVALID_DATA, "Pick one seat for each reserved ticket.")
      }
    } else if (seats.length) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "General admission tickets have no seat. Remove the seat selection.")
    }
    for (let i = 0; i < item.quantity; i++) {
      tickets.push({
        ticketTypeId: type.id,
        seatId: type.sectionKind === "reserved" ? (seats[i] ?? null) : null,
        people: type.admits,
        unitAmountMinor: price.unitAmountMinor,
        sectionId: type.sectionId,
      })
    }
  }
  if (!tickets.length) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Choose at least one ticket.")
  if (tickets.length > MAX_TICKETS_PER_HOLD) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, `One sale can hold at most ${MAX_TICKETS_PER_HOLD} tickets. Split the order.`)
  }
  return { tickets, currencyCode: currencyCode ?? "usd" }
}

async function assertSeatsBelong(trx: Sql, businessId: string, tickets: Planned[]): Promise<void> {
  const seatIds = tickets.map((t) => t.seatId).filter((id): id is string => id !== null)
  if (!seatIds.length) return
  const { rows } = await trx.raw(
    `select id, section_id from ticketing_seat where id in (${placeholders(seatIds)}) and business_id = ? and deleted_at is null`,
    [...seatIds, businessId],
  )
  const sectionOf = new Map(rows.map((row) => [text(row, "id"), text(row, "section_id")]))
  for (const ticket of tickets) {
    if (ticket.seatId && sectionOf.get(ticket.seatId) !== ticket.sectionId) throw notFound("This seat")
  }
}

/** Throws when the planned tickets do not fit what is left of the session. */
async function assertFits(trx: Sql, session: SessionRow, types: Map<string, TypeRow>, tickets: Planned[], now: Date, excludeHoldId?: string): Promise<void> {
  const used = await usage(trx, session.id, now, excludeHoldId)
  const soldOut = () =>
    ticketingError(MedusaError.Types.NOT_ALLOWED, "sold_out", "Not enough places are left for this selection. Choose fewer tickets or another session.")
  const wantedByType = new Map<string, number>()
  const wantedBySection = new Map<string, number>()
  let wanted = 0
  for (const t of tickets) {
    wantedByType.set(t.ticketTypeId, (wantedByType.get(t.ticketTypeId) ?? 0) + t.people)
    wantedBySection.set(t.sectionId, (wantedBySection.get(t.sectionId) ?? 0) + t.people)
    wanted += t.people
  }
  if (used.total + wanted > session.capacity) throw soldOut()
  for (const [typeId, people] of wantedByType) {
    const type = types.get(typeId)
    if (!type || (used.byType.get(typeId) ?? 0) + people > type.allotment) throw soldOut()
  }
  for (const [sectionId, people] of wantedBySection) {
    const capacity = [...types.values()].find((t) => t.sectionId === sectionId)?.sectionCapacity ?? 0
    if ((used.bySection.get(sectionId) ?? 0) + people > capacity) throw soldOut()
  }
  const seats = tickets.map((t) => t.seatId).filter((id): id is string => id !== null)
  const taken = await takenSeats(trx, session.id, seats, now, excludeHoldId)
  if (taken.size) {
    throw ticketingError(MedusaError.Types.NOT_ALLOWED, "seat_taken", "One of these seats was just taken. Pick another seat.")
  }
}

function isOnSale(session: Pick<SessionRow, "status" | "startsAt" | "salesCloseAt">, now: Date): boolean {
  const closes = session.salesCloseAt ?? session.startsAt
  return session.status === "scheduled" && closes.getTime() > now.getTime()
}

function assertOnSale(session: SessionRow, now: Date): void {
  if (!isOnSale(session, now)) {
    throw ticketingError(MedusaError.Types.NOT_ALLOWED, "sales_closed", "Sales for this session have closed.")
  }
}

/**
 * Holds tickets for a short time while the buyer pays. Atomic: either every
 * ticket in the request is held or none is.
 */
export async function holdTickets(db: SqlDatabase, input: HoldInput): Promise<Hold> {
  const now = input.now ?? new Date()
  if (!Number.isSafeInteger(input.holdSeconds) || input.holdSeconds < 30 || input.holdSeconds > 3600) {
    throw new Error("holdSeconds must be between 30 and 3600")
  }
  const holdId = await db.transaction(async (trx) => {
    const session = await lockSession(trx, input.businessId, input.sessionId)
    assertOnSale(session, now)
    const ids = [...new Set(input.tickets.map((t) => t.ticketTypeId))]
    if (!ids.length) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Choose at least one ticket.")
    const types = await ticketTypes(trx, input.businessId, input.sessionId, ids)
    const { tickets, currencyCode } = plan(input.tickets, types, input.prices)
    await assertSeatsBelong(trx, input.businessId, tickets)
    await expireLapsed(trx, session.id, now)
    await assertFits(trx, session, types, tickets, now)

    const addOns = await offeredAddOns(trx, input.businessId, session.id, input.addOns ?? [])
    if (input.promoterId) {
      const promoter = await trx.raw(`select id from ticketing_promoter where id = ? and business_id = ? and deleted_at is null`, [input.promoterId, input.businessId])
      if (!promoter.rows[0]) throw ticketingError(MedusaError.Types.NOT_FOUND, "promoter_unknown", "This promoter was not found.")
    }
    const id = generateEntityId(undefined, "thold")
    const amount =
      tickets.reduce((sum, t) => sum + t.unitAmountMinor, 0) + addOns.reduce((sum, a) => sum + a.unitAmountMinor * a.quantity, 0)
    await trx.raw(
      `insert into ticketing_hold (id, business_id, session_id, channel, status, expires_at, cart_id, staff_user_id, stock_location_id, currency_code, amount_minor, email, add_ons, promoter_id)
       values (?, ?, ?, ?, 'held', ?, ?, ?, ?, ?, ?, ?, ?::jsonb, ?)`,
      [
        id,
        input.businessId,
        session.id,
        input.channel,
        new Date(now.getTime() + input.holdSeconds * 1000),
        input.cartId ?? null,
        input.staffUserId ?? null,
        input.stockLocationId ?? null,
        currencyCode,
        amount,
        input.email ?? null,
        JSON.stringify(addOns),
        input.promoterId ?? null,
      ],
    )
    for (const t of tickets) {
      await trx.raw(
        `insert into ticketing_reservation (id, business_id, hold_id, session_id, ticket_type_id, seat_id, people, unit_amount_minor, status, upgrade_of_reservation_id)
         values (?, ?, ?, ?, ?, ?, ?, ?, 'held', ?)`,
        [generateEntityId(undefined, "tres"), input.businessId, id, session.id, t.ticketTypeId, t.seatId, t.people, t.unitAmountMinor, input.upgradeOfReservationId ?? null],
      )
    }
    return id
  })
  return getHold(db, input.businessId, holdId)
}

/** Keeps only add-ons this session's event offers, with a positive whole quantity. */
async function offeredAddOns(trx: Sql, businessId: string, sessionId: string, lines: AddOnLine[]): Promise<AddOnLine[]> {
  if (!lines.length) return []
  const variantIds = [...new Set(lines.map((l) => l.variantId))]
  const { rows } = await trx.raw(
    `select a.product_variant_id from ticketing_add_on a join ticketing_session s on s.event_id = a.event_id
      where s.id = ? and a.business_id = ? and a.product_variant_id in (${placeholders(variantIds)}) and a.deleted_at is null`,
    [sessionId, businessId, ...variantIds],
  )
  const offered = new Set(rows.map((row) => text(row, "product_variant_id")))
  for (const line of lines) {
    if (!offered.has(line.variantId)) throw notFound("This add-on")
    if (!Number.isSafeInteger(line.quantity) || line.quantity < 1 || line.quantity > 50) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Add-on quantities must be between 1 and 50.")
    }
    if (!Number.isSafeInteger(line.unitAmountMinor) || line.unitAmountMinor < 0) throw new Error("Add-on prices must be whole minor units")
  }
  return lines.map((l) => ({ variantId: l.variantId, quantity: l.quantity, unitAmountMinor: l.unitAmountMinor }))
}

function addOnsFrom(value: unknown): AddOnLine[] {
  if (value === null || value === undefined) return []
  const parsed: unknown = typeof value === "string" ? JSON.parse(value) : value
  if (!Array.isArray(parsed)) return []
  const lines: AddOnLine[] = []
  for (const entry of parsed) {
    if (typeof entry !== "object" || entry === null) continue
    const line: Record<string, unknown> = { ...entry }
    if (typeof line.variantId === "string" && typeof line.quantity === "number" && typeof line.unitAmountMinor === "number") {
      lines.push({ variantId: line.variantId, quantity: line.quantity, unitAmountMinor: line.unitAmountMinor })
    }
  }
  return lines
}

function holdFromRow(row: Record<string, unknown>, tickets: HoldTicket[]): Hold {
  const channel = text(row, "channel")
  const status = text(row, "status")
  if (channel !== "online" && channel !== "box_office") throw new Error(`Unknown channel ${channel}`)
  if (status !== "held" && status !== "confirmed" && status !== "released" && status !== "expired") throw new Error(`Unknown hold status ${status}`)
  return {
    id: text(row, "id"),
    businessId: text(row, "business_id"),
    sessionId: text(row, "session_id"),
    channel,
    status,
    expiresAt: date(row, "expires_at"),
    cartId: nullableText(row, "cart_id"),
    orderId: nullableText(row, "order_id"),
    staffUserId: nullableText(row, "staff_user_id"),
    stockLocationId: nullableText(row, "stock_location_id"),
    currencyCode: text(row, "currency_code"),
    amountMinor: int(row, "amount_minor"),
    email: nullableText(row, "email"),
    promoterId: nullableText(row, "promoter_id"),
    createdAt: date(row, "created_at"),
    addOns: addOnsFrom(row.add_ons),
    tickets,
  }
}

function ticketFromRow(row: Record<string, unknown>): HoldTicket {
  const status = text(row, "status")
  if (status !== "held" && status !== "sold" && status !== "released" && status !== "refunded") throw new Error(`Unknown reservation status ${status}`)
  return {
    id: text(row, "id"),
    ticketTypeId: text(row, "ticket_type_id"),
    seatId: nullableText(row, "seat_id"),
    people: int(row, "people"),
    unitAmountMinor: int(row, "unit_amount_minor"),
    status,
    upgradeOfReservationId: nullableText(row, "upgrade_of_reservation_id"),
  }
}

/** A hold of this business, with its tickets; another business's hold is not found. */
export async function getHold(db: Sql, businessId: string, holdId: string, lock = false): Promise<Hold> {
  const { rows } = await db.raw(
    `select * from ticketing_hold where id = ? and business_id = ? and deleted_at is null${lock ? " for update" : ""}`,
    [holdId, businessId],
  )
  if (!rows[0]) throw notFound("This hold")
  const tickets = await db.raw(`select * from ticketing_reservation where hold_id = ? and deleted_at is null order by created_at, id`, [holdId])
  return holdFromRow(rows[0], tickets.rows.map(ticketFromRow))
}

/** Lets a held hold go before it lapses. A confirmed hold cannot be released; refund it instead. */
export async function releaseHold(db: SqlDatabase, businessId: string, holdId: string): Promise<Hold> {
  await db.transaction(async (trx) => {
    const hold = await getHold(trx, businessId, holdId, true)
    if (hold.status === "confirmed") {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This sale is paid. Refund the tickets instead of releasing them.")
    }
    if (hold.status !== "held") return
    await trx.raw(`update ticketing_hold set status = 'released', updated_at = now() where id = ?`, [holdId])
    await trx.raw(`update ticketing_reservation set status = 'released', updated_at = now() where hold_id = ? and status = 'held'`, [holdId])
  })
  return getHold(db, businessId, holdId)
}

/**
 * Marks every lapsed hold expired and releases its tickets. Called by the
 * scheduled job (src/jobs/expire-ticket-holds.ts); capacity already ignores
 * these holds, so this keeps the tables honest and the seat index small.
 */
export async function expireLapsedHolds(db: SqlDatabase, now = new Date(), limit = 500): Promise<number> {
  return db.transaction(async (trx) => {
    const { rows } = await trx.raw(
      `update ticketing_hold set status = 'expired', updated_at = now()
        where id in (
          select id from ticketing_hold
           where status = 'held' and expires_at <= ? and deleted_at is null
           order by expires_at
           limit ?
           for update skip locked)
        returning id`,
      [now, limit],
    )
    const ids = rows.map((row) => text(row, "id"))
    if (ids.length) {
      await trx.raw(
        `update ticketing_reservation set status = 'released', updated_at = now() where hold_id in (${placeholders(ids)}) and status = 'held'`,
        ids,
      )
    }
    return ids.length
  })
}

/**
 * Confirms a hold once its payment is verified or its cart is completing.
 * A hold still in time is confirmed as it stands. A hold that lapsed while the
 * buyer paid is confirmed only if every one of its tickets still fits;
 * otherwise this throws and the caller must refund. Idempotent for a hold
 * that is already confirmed.
 */
export async function confirmHold(trx: Sql, businessId: string, holdId: string, now = new Date()): Promise<{ hold: Hold; alreadyConfirmed: boolean }> {
  const first = await getHold(trx, businessId, holdId)
  const session = await lockSession(trx, businessId, first.sessionId)
  const hold = await getHold(trx, businessId, holdId, true)
  if (hold.status === "confirmed") return { hold, alreadyConfirmed: true }
  const live = hold.status === "held" && hold.expiresAt.getTime() > now.getTime()
  if (!live) {
    const ids = [...new Set(hold.tickets.map((t) => t.ticketTypeId))]
    const types = await ticketTypes(trx, businessId, session.id, ids)
    const planned: Planned[] = hold.tickets.map((t) => {
      const type = types.get(t.ticketTypeId)
      if (!type) throw notFound("This ticket type")
      return { ticketTypeId: t.ticketTypeId, seatId: t.seatId, people: t.people, unitAmountMinor: t.unitAmountMinor, sectionId: type.sectionId }
    })
    await expireLapsed(trx, session.id, now)
    try {
      await assertFits(trx, session, types, planned, now, hold.id)
    } catch {
      throw ticketingError(MedusaError.Types.NOT_ALLOWED, "hold_lapsed_refunded", "The hold on these tickets ran out and the places sold during payment. The payment is refunded.")
    }
  }
  await trx.raw(`update ticketing_hold set status = 'confirmed', updated_at = now() where id = ?`, [hold.id])
  await trx.raw(`update ticketing_reservation set status = 'held', updated_at = now() where hold_id = ? and status in ('held', 'released')`, [hold.id])
  return { hold: await getHold(trx, businessId, holdId), alreadyConfirmed: false }
}

/** Undoes confirmHold for a cart whose completion failed after it (online checkout compensation). */
export async function unconfirmHold(trx: Sql, businessId: string, holdId: string, expiresAt: Date): Promise<void> {
  await trx.raw(
    `update ticketing_hold set status = 'held', expires_at = ?, updated_at = now() where id = ? and business_id = ? and status = 'confirmed' and order_id is null`,
    [expiresAt, holdId, businessId],
  )
}

export type PaymentRecord = {
  provider: "square" | "medusa"
  providerPaymentId: string
  amountMinor: number
  currencyCode: string
}

/**
 * Records the verified payment of a confirmed hold. One row per hold and per
 * provider payment id: recording the same payment again returns the existing
 * row, and the same payment for a different hold is refused.
 */
export async function recordPayment(trx: Sql, businessId: string, holdId: string, payment: PaymentRecord): Promise<string> {
  const existing = await trx.raw(`select id, provider, provider_payment_id from ticketing_payment where hold_id = ? and deleted_at is null`, [holdId])
  const row = existing.rows[0]
  if (row) {
    if (text(row, "provider") !== payment.provider || text(row, "provider_payment_id") !== payment.providerPaymentId) {
      throw new MedusaError(MedusaError.Types.CONFLICT, "This sale is already paid by another payment.")
    }
    return text(row, "id")
  }
  const id = generateEntityId(undefined, "tpay")
  const inserted = await trx.raw(
    `insert into ticketing_payment (id, business_id, hold_id, provider, provider_payment_id, amount_minor, currency_code)
     values (?, ?, ?, ?, ?, ?, ?)
     on conflict do nothing
     returning id`,
    [id, businessId, holdId, payment.provider, payment.providerPaymentId, payment.amountMinor, payment.currencyCode],
  )
  if (!inserted.rows[0]) throw new MedusaError(MedusaError.Types.CONFLICT, "This payment already paid for another sale.")
  return id
}

/**
 * Attaches the Medusa order to a confirmed hold, sells its tickets, issues
 * one credential per ticket and queues the delivery. Safe to run again: an
 * order already attached must match, credentials are unique per ticket and
 * the delivery is unique per hold.
 */
export async function attachOrder(trx: Sql, businessId: string, holdId: string, orderId: string, email: string | null): Promise<Hold> {
  const hold = await getHold(trx, businessId, holdId, true)
  if (hold.status !== "confirmed") throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Only a confirmed sale can get an order.")
  if (hold.orderId && hold.orderId !== orderId) throw new MedusaError(MedusaError.Types.CONFLICT, "This sale already has a different order.")
  await trx.raw(`update ticketing_hold set order_id = ?, email = coalesce(?, email), updated_at = now() where id = ?`, [orderId, email, holdId])
  await trx.raw(`update ticketing_payment set order_id = ?, updated_at = now() where hold_id = ?`, [orderId, holdId])
  await trx.raw(`update ticketing_reservation set status = 'sold', updated_at = now() where hold_id = ? and status = 'held'`, [holdId])
  for (const ticket of hold.tickets) {
    await trx.raw(
      `insert into ticketing_credential (id, business_id, reservation_id, session_id, order_id, admits, status)
       values (?, ?, ?, ?, ?, ?, 'active')
       on conflict do nothing`,
      [generateEntityId(undefined, "tcred"), businessId, ticket.id, hold.sessionId, orderId, ticket.people],
    )
    if (ticket.upgradeOfReservationId) await retireUpgraded(trx, businessId, ticket.upgradeOfReservationId, orderId)
  }
  await trx.raw(
    `insert into ticketing_delivery (id, business_id, hold_id, order_id, email, status)
     values (?, ?, ?, ?, ?, 'pending')
     on conflict do nothing`,
    [generateEntityId(undefined, "tdel"), businessId, holdId, orderId, email ?? hold.email],
  )
  return getHold(trx, businessId, holdId)
}

/** The ticket an upgrade replaced: its credential stops admitting and its place goes back on sale. */
async function retireUpgraded(trx: Sql, businessId: string, reservationId: string, orderId: string): Promise<void> {
  await trx.raw(
    `update ticketing_credential set status = 'revoked', revoked_at = now(), revoke_reason = ?, updated_at = now()
      where reservation_id = ? and business_id = ? and status = 'active'`,
    [`upgraded:${orderId}`, reservationId, businessId],
  )
  await trx.raw(
    `update ticketing_reservation set status = 'released', updated_at = now() where id = ? and business_id = ? and status = 'sold'`,
    [reservationId, businessId],
  )
}

export type UpgradeQuote = { reservationId: string; fromTypeId: string; toTypeId: string; sessionId: string }

/**
 * Checks that a sold ticket may move to another ticket type: the credential
 * is still active and the target is listed in the source type's upgrade_to.
 */
export async function upgradeQuote(db: Sql, businessId: string, credentialId: string, toTypeId: string): Promise<UpgradeQuote> {
  const { rows } = await db.raw(
    `select c.status, r.id as reservation_id, r.ticket_type_id, r.session_id, t.upgrade_to
       from ticketing_credential c
       join ticketing_reservation r on r.id = c.reservation_id
       join ticketing_ticket_type t on t.id = r.ticket_type_id
      where c.id = ? and c.business_id = ? and c.deleted_at is null`,
    [credentialId, businessId],
  )
  const row = rows[0]
  if (!row) throw notFound("This ticket")
  if (text(row, "status") !== "active") throw ticketingError(MedusaError.Types.NOT_ALLOWED, "ticket_inactive", "Only an unused, valid ticket can be upgraded.")
  if (!upgradeList(row.upgrade_to).includes(toTypeId)) {
    throw ticketingError(MedusaError.Types.NOT_ALLOWED, "upgrade_not_allowed", "This ticket cannot be upgraded to that ticket type.")
  }
  return { reservationId: text(row, "reservation_id"), fromTypeId: text(row, "ticket_type_id"), toTypeId, sessionId: text(row, "session_id") }
}

export type RefundPlan = {
  paymentId: string
  provider: "square" | "medusa"
  providerPaymentId: string
  orderId: string
  holdId: string
  amountMinor: number
  currencyCode: string
  credentialIds: string[]
}

/**
 * What refunding these credentials would return, before any money moves.
 * All must belong to one paid sale of this business, be unused and active,
 * and have a refundable ticket type.
 */
export async function planRefund(db: Sql, businessId: string, credentialIds: string[]): Promise<RefundPlan> {
  const ids = [...new Set(credentialIds)]
  if (!ids.length) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Choose at least one ticket to refund.")
  const { rows } = await db.raw(
    `select c.id, c.status, r.unit_amount_minor, r.hold_id, t.refund_policy, p.id as payment_id, p.provider, p.provider_payment_id, p.order_id, p.currency_code,
            p.amount_minor - p.refunded_minor as refundable
       from ticketing_credential c
       join ticketing_reservation r on r.id = c.reservation_id
       join ticketing_ticket_type t on t.id = r.ticket_type_id
       left join ticketing_payment p on p.hold_id = r.hold_id
      where c.id in (${placeholders(ids)}) and c.business_id = ? and c.deleted_at is null`,
    [...ids, businessId],
  )
  if (rows.length !== ids.length) throw notFound("One of these tickets")
  if (new Set(rows.map((row) => text(row, "hold_id"))).size !== 1) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Refund tickets from one sale at a time.")
  for (const row of rows) {
    const status = text(row, "status")
    if (status === "admitted") throw ticketingError(MedusaError.Types.NOT_ALLOWED, "ticket_used", "A ticket that was already used to enter cannot be refunded.")
    if (status !== "active") throw ticketingError(MedusaError.Types.NOT_ALLOWED, "ticket_inactive", "One of these tickets is already refunded or replaced.")
    if (text(row, "refund_policy") === "non_refundable") throw ticketingError(MedusaError.Types.NOT_ALLOWED, "not_refundable", "This ticket type is non-refundable.")
  }
  const first = rows[0]
  if (!first) throw notFound("One of these tickets")
  if (nullableText(first, "payment_id") === null) {
    throw ticketingError(MedusaError.Types.NOT_ALLOWED, "not_refundable", "These tickets were free, so there is no payment to refund.")
  }
  const amount = rows.reduce((sum, row) => sum + int(row, "unit_amount_minor"), 0)
  if (amount > int(first, "refundable")) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This refund is more than what is left to refund on the sale.")
  const provider = text(first, "provider")
  if (provider !== "square" && provider !== "medusa") throw new Error(`Unknown provider ${provider}`)
  const orderId = nullableText(first, "order_id")
  if (!orderId) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This sale has no order yet. Try again in a minute.")
  return {
    paymentId: text(first, "payment_id"),
    provider,
    providerPaymentId: text(first, "provider_payment_id"),
    orderId,
    holdId: text(first, "hold_id"),
    amountMinor: amount,
    currencyCode: text(first, "currency_code"),
    credentialIds: ids,
  }
}

/**
 * Records a refund the provider confirmed: revokes the credentials and, per
 * each ticket type's refund_policy, returns the places to sale or keeps them
 * out. Idempotent per provider refund id.
 */
export async function applyRefund(
  db: SqlDatabase,
  businessId: string,
  refundPlan: RefundPlan,
  providerRefundId: string,
  staffUserId: string | null,
): Promise<{ refundId: string; duplicate: boolean }> {
  return db.transaction(async (trx) => {
    const seen = await trx.raw(`select id from ticketing_refund where provider_refund_id = ?`, [providerRefundId])
    if (seen.rows[0]) return { refundId: text(seen.rows[0], "id"), duplicate: true }
    const { rows } = await trx.raw(
      `select c.id, c.status, c.reservation_id, t.refund_policy
         from ticketing_credential c
         join ticketing_reservation r on r.id = c.reservation_id
         join ticketing_ticket_type t on t.id = r.ticket_type_id
        where c.id in (${placeholders(refundPlan.credentialIds)}) and c.business_id = ?
        for update of c`,
      [...refundPlan.credentialIds, businessId],
    )
    if (rows.length !== refundPlan.credentialIds.length || rows.some((row) => text(row, "status") !== "active")) {
      throw new MedusaError(MedusaError.Types.CONFLICT, "These tickets changed while the refund ran. Check the order before refunding again.")
    }
    for (const row of rows) {
      await trx.raw(
        `update ticketing_credential set status = 'revoked', revoked_at = now(), revoke_reason = 'refunded', updated_at = now() where id = ?`,
        [text(row, "id")],
      )
      await trx.raw(`update ticketing_reservation set status = 'refunded', restocked = ?, updated_at = now() where id = ?`, [
        text(row, "refund_policy") === "restock",
        text(row, "reservation_id"),
      ])
    }
    await trx.raw(`update ticketing_payment set refunded_minor = refunded_minor + ?, updated_at = now() where id = ?`, [refundPlan.amountMinor, refundPlan.paymentId])
    const refundId = generateEntityId(undefined, "tref")
    await trx.raw(
      `insert into ticketing_refund (id, business_id, payment_id, provider_refund_id, amount_minor, credential_ids, staff_user_id)
       values (?, ?, ?, ?, ?, ?::jsonb, ?)`,
      [refundId, businessId, refundPlan.paymentId, providerRefundId, refundPlan.amountMinor, JSON.stringify(refundPlan.credentialIds), staffUserId],
    )
    return { refundId, duplicate: false }
  })
}

export type Availability = { ticketTypeId: string; remainingPeople: number; remainingTickets: number }

/** What is left per ticket type, for the box office screen and the storefront. */
export async function availability(
  db: Sql, businessId: string, sessionId: string, now = new Date(),
  options: { sellableOnly?: boolean } = {},
): Promise<Availability[]> {
  const session = await db.raw(
    `select capacity, status, starts_at, sales_close_at from ticketing_session
      where id = ? and business_id = ? and deleted_at is null`,
    [sessionId, businessId],
  )
  const sessionRow = session.rows[0]
  if (!sessionRow) throw notFound("This session")
  const capacity = int(sessionRow, "capacity")
  // Box-office staff still need operational counts even after sales close.
  const sellable = !options.sellableOnly || isOnSale({
    status: text(sessionRow, "status"),
    startsAt: date(sessionRow, "starts_at"),
    salesCloseAt: nullableDate(sessionRow, "sales_close_at"),
  }, now)
  const { rows } = await db.raw(
    `select t.id, t.section_id, t.admits, t.allotment, s.capacity as section_capacity
       from ticketing_ticket_type t join ticketing_section s on s.id = t.section_id
      where t.session_id = ? and t.business_id = ? and t.deleted_at is null
      order by t.created_at, t.id`,
    [sessionId, businessId],
  )
  if (!sellable) return rows.map((row) => ({ ticketTypeId: text(row, "id"), remainingPeople: 0, remainingTickets: 0 }))
  const used = await usage(db, sessionId, now)
  return rows.map((row) => {
    const id = text(row, "id")
    const remaining = Math.max(
      0,
      Math.min(
        int(row, "allotment") - (used.byType.get(id) ?? 0),
        int(row, "section_capacity") - (used.bySection.get(text(row, "section_id")) ?? 0),
        capacity - used.total,
      ),
    )
    return { ticketTypeId: id, remainingPeople: remaining, remainingTickets: Math.floor(remaining / int(row, "admits")) }
  })
}
