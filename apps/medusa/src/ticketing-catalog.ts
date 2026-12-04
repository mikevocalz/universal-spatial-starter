// Reads and writes behind the Events & Ticketing admin: venues, events,
// sessions, ticket types, promoters, seat maps, attendees and sales. Every
// function takes the staff member's business and never returns or changes a
// row of another business; another business's id is not found.
import type { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { createProductsWorkflow, createProductVariantsWorkflow, setProductProductOptionsWorkflow, updateProductVariantsWorkflow } from "@medusajs/medusa/core-flows"

import type {
  TicketingAddOnKind,
  TicketingAttendeeListResponse,
  TicketingEvent,
  TicketingPromoter,
  TicketingSeatMapResponse,
  TicketingSession,
  TicketingTicketType,
  TicketingVenue,
} from "../../../packages/commerce/ticketing/contract.js" with { "resolution-mode": "import" }
import { TICKETING_MODULE } from "./modules/ticketing"
import { getHold, ticketingError, upgradeList, type Hold } from "./modules/ticketing/capacity"
import type TicketingModuleService from "./modules/ticketing/service"
import { date, int, nullableDate, nullableText, placeholders, text, type SqlDatabase } from "./modules/ticketing/sql"
import { defaultRegion, ticketingDb, variantPrices } from "./ticketing"

export const TICKET_OPTION = "Ticket"

const notFound = (what: string) => new MedusaError(MedusaError.Types.NOT_FOUND, `${what} was not found.`)
const service = (container: MedusaContainer) => container.resolve<TicketingModuleService>(TICKETING_MODULE)
const iso = (d: Date | null) => (d ? d.toISOString() : null)



// ------------------------------------------------------------------ reads

export async function venues(db: SqlDatabase, businessId: string, ids?: string[]): Promise<TicketingVenue[]> {
  const filter = ids?.length ? ` and v.id in (${placeholders(ids)})` : ""
  const { rows } = await db.raw(`select * from ticketing_venue v where v.business_id = ? and v.deleted_at is null${filter} order by v.name`, [businessId, ...(ids ?? [])])
  if (!rows.length) return []
  const venueIds = rows.map((r) => text(r, "id"))
  const sections = await db.raw(
    `select s.*, (select count(*)::int from ticketing_seat t where t.section_id = s.id and t.deleted_at is null) as seat_count
       from ticketing_section s where s.venue_id in (${placeholders(venueIds)}) and s.deleted_at is null order by s.created_at, s.id`,
    venueIds,
  )
  return rows.map((v) => ({
    id: text(v, "id"),
    name: text(v, "name"),
    address: nullableText(v, "address"),
    time_zone: text(v, "time_zone"),
    stock_location_id: nullableText(v, "stock_location_id"),
    sections: sections.rows
      .filter((s) => text(s, "venue_id") === text(v, "id"))
      .map((s) => ({
        id: text(s, "id"),
        name: text(s, "name"),
        kind: text(s, "kind") === "reserved" ? ("reserved" as const) : ("general_admission" as const),
        capacity: int(s, "capacity"),
        seat_count: int(s, "seat_count"),
      })),
  }))
}

export async function venue(db: SqlDatabase, businessId: string, id: string): Promise<TicketingVenue> {
  const [found] = await venues(db, businessId, [id])
  if (!found) throw notFound("This venue")
  return found
}

function sessionJson(row: Record<string, unknown>): TicketingSession {
  return {
    id: text(row, "id"),
    starts_at: date(row, "starts_at").toISOString(),
    ends_at: date(row, "ends_at").toISOString(),
    capacity: int(row, "capacity"),
    sales_close_at: iso(nullableDate(row, "sales_close_at")),
    status: text(row, "status") === "cancelled" ? "cancelled" : "scheduled",
  }
}

const EVENT_KINDS = ["collection_launch", "exhibition", "private_showcase", "vip_evening", "workshop"] as const
const TICKET_KINDS = ["general_admission", "vip", "comp", "group"] as const
const POLICIES = ["restock", "no_restock", "non_refundable"] as const
const ADD_ON_KINDS = ["parking", "coat_check", "merchandise", "food_and_beverage"] as const
const EVENT_STATUSES = ["draft", "on_sale", "closed"] as const

function oneOf<T extends string>(values: readonly T[], value: unknown, field: string): T {
  const found = values.find((v) => v === value)
  if (!found) throw new MedusaError(MedusaError.Types.INVALID_DATA, `${field} must be one of ${values.join(", ")}.`)
  return found
}

export async function events(
  container: MedusaContainer,
  businessId: string,
  filter: { ids?: string[]; status?: string; limit?: number; offset?: number } = {},
): Promise<{ events: TicketingEvent[]; count: number }> {
  const db = ticketingDb(container)
  const where = ["e.business_id = ?", "e.deleted_at is null"]
  const bindings: unknown[] = [businessId]
  if (filter.ids?.length) {
    where.push(`e.id in (${placeholders(filter.ids)})`)
    bindings.push(...filter.ids)
  }
  if (filter.status) {
    where.push("e.status = ?")
    bindings.push(oneOf(EVENT_STATUSES, filter.status, "status"))
  }
  const counted = await db.raw(`select count(*)::int as n from ticketing_event e where ${where.join(" and ")}`, bindings)
  const { rows } = await db.raw(
    `select e.* from ticketing_event e where ${where.join(" and ")}
      order by (select min(s.starts_at) from ticketing_session s where s.event_id = e.id) nulls last, e.created_at
      limit ? offset ?`,
    [...bindings, filter.limit ?? 50, filter.offset ?? 0],
  )
  if (!rows.length) return { events: [], count: int(counted.rows[0] ?? { n: 0 }, "n") }
  const eventIds = rows.map((r) => text(r, "id"))
  const venueList = await venues(db, businessId, [...new Set(rows.map((r) => text(r, "venue_id")))])
  const sessions = await db.raw(`select * from ticketing_session where event_id in (${placeholders(eventIds)}) and deleted_at is null order by starts_at`, eventIds)
  const sessionIds = sessions.rows.map((s) => text(s, "id"))
  const types = sessionIds.length
    ? (await db.raw(`select * from ticketing_ticket_type where session_id in (${placeholders(sessionIds)}) and deleted_at is null order by created_at, id`, sessionIds)).rows
    : []
  const addOns = (await db.raw(`select * from ticketing_add_on where event_id in (${placeholders(eventIds)}) and deleted_at is null order by created_at, id`, eventIds)).rows

  const region = await defaultRegion(container)
  const variantIds = [...types.map((t) => text(t, "product_variant_id")), ...addOns.map((a) => text(a, "product_variant_id"))]
  const prices = await variantPrices(container, variantIds, region)
  const titles = new Map<string, string>()
  if (addOns.length) {
    const variants = await container.resolve(Modules.PRODUCT).listProductVariants({ id: addOns.map((a) => text(a, "product_variant_id")) }, { relations: ["product"] })
    for (const v of variants) titles.set(v.id, v.product?.title ?? v.title ?? "")
  }
  const money = (variantId: string) => {
    const amount = prices.get(variantId)
    return amount === undefined ? null : { amount, currency: region.currencyCode.toUpperCase() }
  }

  return {
    count: int(counted.rows[0] ?? { n: 0 }, "n"),
    events: rows.map((e) => {
      const id = text(e, "id")
      const mySessions = sessions.rows.filter((s) => text(s, "event_id") === id)
      const mySessionIds = new Set(mySessions.map((s) => text(s, "id")))
      const ticketTypes: TicketingTicketType[] = types
        .filter((t) => mySessionIds.has(text(t, "session_id")))
        .map((t) => ({
          id: text(t, "id"),
          session_id: text(t, "session_id"),
          section_id: text(t, "section_id"),
          name: text(t, "name"),
          kind: oneOf(TICKET_KINDS, t.kind, "kind"),
          price: money(text(t, "product_variant_id")),
          admits: int(t, "admits"),
          allotment: int(t, "allotment"),
          refund_policy: oneOf(POLICIES, t.refund_policy, "refund_policy"),
          upgrade_to: upgradeList(t.upgrade_to),
          variant_id: text(t, "product_variant_id"),
        }))
      const v = venueList.find((x) => x.id === text(e, "venue_id"))
      if (!v) throw notFound("This event's venue")
      return {
        id,
        title: text(e, "title"),
        kind: oneOf(EVENT_KINDS, e.kind, "kind"),
        status: oneOf(EVENT_STATUSES, e.status, "status"),
        product_id: text(e, "product_id"),
        venue: v,
        sessions: mySessions.map(sessionJson),
        ticket_types: ticketTypes,
        add_ons: addOns
          .filter((a) => text(a, "event_id") === id)
          .map((a) => ({
            id: text(a, "id"),
            variant_id: text(a, "product_variant_id"),
            kind: oneOf(ADD_ON_KINDS, a.kind, "kind"),
            title: titles.get(text(a, "product_variant_id")) ?? "",
            price: money(text(a, "product_variant_id")),
          })),
      }
    }),
  }
}

export async function event(container: MedusaContainer, businessId: string, id: string): Promise<TicketingEvent> {
  const { events: found } = await events(container, businessId, { ids: [id] })
  if (!found[0]) throw notFound("This event")
  return found[0]
}

const LIVE_SEAT = `(r.status = 'sold' or (r.status = 'refunded' and not r.restocked) or (r.status = 'held' and (h.status = 'confirmed' or (h.status = 'held' and h.expires_at > ?))))`

export async function seatMap(db: SqlDatabase, businessId: string, sessionId: string, now = new Date()): Promise<TicketingSeatMapResponse> {
  const { rows: sessions } = await db.raw(
    `select s.id, e.venue_id from ticketing_session s join ticketing_event e on e.id = s.event_id where s.id = ? and s.business_id = ? and s.deleted_at is null`,
    [sessionId, businessId],
  )
  if (!sessions[0]) throw notFound("This session")
  const { rows: seats } = await db.raw(
    `select sec.id as section_id, sec.name as section_name, seat.id, seat.row_label, seat.seat_number,
            (select case when count(*) = 0 then null when bool_and(r.status = 'held' and h.status = 'held') then 'held' else 'sold' end
               from ticketing_reservation r join ticketing_hold h on h.id = r.hold_id
              where r.session_id = ? and r.seat_id = seat.id and r.deleted_at is null and ${LIVE_SEAT}) as state
       from ticketing_section sec join ticketing_seat seat on seat.section_id = sec.id and seat.deleted_at is null
      where sec.venue_id = ? and sec.kind = 'reserved' and sec.deleted_at is null
      order by sec.created_at, sec.id, seat.row_label, length(seat.seat_number), seat.seat_number`,
    [sessionId, now, text(sessions[0], "venue_id")],
  )
  const sections = new Map<string, TicketingSeatMapResponse["sections"][number]>()
  for (const s of seats) {
    const id = text(s, "section_id")
    const section = sections.get(id) ?? { id, name: text(s, "section_name"), seats: [] }
    const state = nullableText(s, "state")
    section.seats.push({ id: text(s, "id"), row: text(s, "row_label"), number: text(s, "seat_number"), state: state === "held" ? "held" : state === "sold" ? "sold" : "available" })
    sections.set(id, section)
  }
  return { sections: [...sections.values()] }
}

export async function attendees(
  db: SqlDatabase,
  businessId: string,
  sessionId: string,
  query: { q?: string; status?: string; limit: number; offset: number },
): Promise<TicketingAttendeeListResponse> {
  const session = await db.raw(`select id from ticketing_session where id = ? and business_id = ? and deleted_at is null`, [sessionId, businessId])
  if (!session.rows[0]) throw notFound("This session")
  const where = ["c.session_id = ?", "c.business_id = ?", "c.deleted_at is null"]
  const bindings: unknown[] = [sessionId, businessId]
  if (query.status) {
    where.push("c.status = ?")
    bindings.push(oneOf(["active", "admitted", "revoked"] as const, query.status, "status"))
  }
  if (query.q) {
    where.push("(h.email ilike ? or c.id = ? or c.order_id = ?)")
    bindings.push(`%${query.q.replace(/[%_\\]/g, (m) => `\\${m}`)}%`, query.q, query.q)
  }
  const from = `from ticketing_credential c
       join ticketing_reservation r on r.id = c.reservation_id
       join ticketing_hold h on h.id = r.hold_id
       join ticketing_ticket_type t on t.id = r.ticket_type_id
       left join ticketing_seat seat on seat.id = r.seat_id
      where ${where.join(" and ")}`
  const counted = await db.raw(`select count(*)::int as n ${from}`, bindings)
  const { rows } = await db.raw(
    `select c.id, c.status, c.admits, c.admitted_at, c.order_id, h.email, h.channel, t.id as type_id, t.name as type_name, t.kind as type_kind, seat.row_label, seat.seat_number
     ${from} order by c.created_at, c.id limit ? offset ?`,
    [...bindings, query.limit, query.offset],
  )
  return {
    count: int(counted.rows[0] ?? { n: 0 }, "n"),
    limit: query.limit,
    offset: query.offset,
    attendees: rows.map((row) => {
      const rowLabel = nullableText(row, "row_label")
      const seatNumber = nullableText(row, "seat_number")
      return {
        credential_id: text(row, "id"),
        ticket_type: { id: text(row, "type_id"), name: text(row, "type_name"), kind: oneOf(TICKET_KINDS, row.type_kind, "kind") },
        seat: rowLabel && seatNumber ? { row: rowLabel, number: seatNumber } : null,
        admits: int(row, "admits"),
        holder_email: nullableText(row, "email"),
        status: oneOf(["active", "admitted", "revoked"] as const, row.status, "status"),
        admitted_at: iso(nullableDate(row, "admitted_at")),
        order_id: text(row, "order_id"),
        channel: text(row, "channel") === "online" ? "online" : "box_office",
      }
    }),
  }
}

export async function sales(
  db: SqlDatabase,
  businessId: string,
  filter: { sessionId?: string; channel?: string; staffUserId?: string; promoterId?: string; limit: number; offset: number },
): Promise<{ sales: Hold[]; count: number }> {
  const where = ["business_id = ?", "status = 'confirmed'", "deleted_at is null"]
  const bindings: unknown[] = [businessId]
  const add = (sql: string, value: unknown) => {
    where.push(sql)
    bindings.push(value)
  }
  if (filter.sessionId) add("session_id = ?", filter.sessionId)
  if (filter.channel) add("channel = ?", oneOf(["online", "box_office"] as const, filter.channel, "channel"))
  if (filter.staffUserId) add("staff_user_id = ?", filter.staffUserId)
  if (filter.promoterId) add("promoter_id = ?", filter.promoterId)
  const counted = await db.raw(`select count(*)::int as n from ticketing_hold where ${where.join(" and ")}`, bindings)
  const { rows } = await db.raw(`select id from ticketing_hold where ${where.join(" and ")} order by created_at desc, id limit ? offset ?`, [...bindings, filter.limit, filter.offset])
  const holds: Hold[] = []
  for (const row of rows) holds.push(await getHold(db, businessId, text(row, "id")))
  return { sales: holds, count: int(counted.rows[0] ?? { n: 0 }, "n") }
}

// ------------------------------------------------------------------ writes

export type SectionInput = { name: string; kind: "general_admission"; capacity: number } | { name: string; kind: "reserved"; rows: string[]; seatsPerRow: number }

export async function createVenue(
  container: MedusaContainer,
  businessId: string,
  input: { name: string; address: string | null; timeZone: string; stockLocationId: string | null; sections: SectionInput[] },
): Promise<TicketingVenue> {
  const svc = service(container)
  const created = await svc.createTicketingVenues({ business_id: businessId, name: input.name, address: input.address, time_zone: input.timeZone, stock_location_id: input.stockLocationId })
  for (const section of input.sections) {
    if (section.kind === "general_admission") {
      await svc.createTicketingSections({ business_id: businessId, venue_id: created.id, name: section.name, kind: "general_admission", capacity: section.capacity })
      continue
    }
    const made = await svc.createTicketingSections({
      business_id: businessId,
      venue_id: created.id,
      name: section.name,
      kind: "reserved",
      capacity: section.rows.length * section.seatsPerRow,
    })
    await svc.createTicketingSeats(
      section.rows.flatMap((row) => Array.from({ length: section.seatsPerRow }, (_, i) => ({ business_id: businessId, section_id: made.id, row_label: row, seat_number: String(i + 1) }))),
    )
  }
  return venue(ticketingDb(container), businessId, created.id)
}

export async function updateVenue(
  container: MedusaContainer,
  businessId: string,
  id: string,
  update: { name?: string; address?: string | null; time_zone?: string; stock_location_id?: string | null },
): Promise<TicketingVenue> {
  const db = ticketingDb(container)
  await venue(db, businessId, id)
  await service(container).updateTicketingVenues({ id, ...update })
  return venue(db, businessId, id)
}

async function salesChannelIds(container: MedusaContainer): Promise<{ id: string }[]> {
  const channels = await container.resolve(Modules.SALES_CHANNEL).listSalesChannels({})
  return channels.map((c) => ({ id: c.id }))
}

async function setAddOns(container: MedusaContainer, businessId: string, eventId: string, addOns: { variant_id: string; kind: TicketingAddOnKind }[]): Promise<void> {
  const svc = service(container)
  const existing = await svc.listTicketingAddOns({ event_id: eventId })
  const wanted = new Map(addOns.map((a) => [a.variant_id, a.kind]))
  const remove = existing.filter((a) => !wanted.has(a.product_variant_id)).map((a) => a.id)
  if (remove.length) await svc.softDeleteTicketingAddOns(remove)
  const variants = addOns.length ? await container.resolve(Modules.PRODUCT).listProductVariants({ id: addOns.map((a) => a.variant_id) }) : []
  if (variants.length !== new Set(addOns.map((a) => a.variant_id)).size) throw notFound("One of these add-on products")
  const add = addOns.filter((a) => !existing.some((e) => e.product_variant_id === a.variant_id))
  if (add.length) await svc.createTicketingAddOns(add.map((a) => ({ business_id: businessId, event_id: eventId, product_variant_id: a.variant_id, kind: oneOf(ADD_ON_KINDS, a.kind, "kind") })))
}

export async function createEvent(
  container: MedusaContainer,
  businessId: string,
  input: { venueId: string; title: string; kind: string; description?: string | null; status?: string | null; addOns: { variant_id: string; kind: TicketingAddOnKind }[] },
): Promise<TicketingEvent> {
  await venue(ticketingDb(container), businessId, input.venueId)
  const kind = oneOf(EVENT_KINDS, input.kind, "kind")
  const status = input.status ? oneOf(EVENT_STATUSES, input.status, "status") : "draft"
  // The event's product: a "Ticket" option whose values are the ticket type
  // names, one variant per type, no inventory and no shipping profile.
  const { result } = await createProductsWorkflow(container).run({
    input: {
      products: [
        {
          title: input.title,
          description: input.description ?? undefined,
          status: "published",
          sales_channels: await salesChannelIds(container),
          options: [{ title: TICKET_OPTION, values: ["Admission"] }],
        },
      ],
    },
  })
  const product = result[0]
  if (!product) throw new Error("The event's product was not created")
  const created = await service(container).createTicketingEvents({ business_id: businessId, venue_id: input.venueId, product_id: product.id, title: input.title, kind, status })
  await container.resolve("link").create({ [TICKETING_MODULE]: { ticketing_event_id: created.id }, [Modules.PRODUCT]: { product_id: product.id } })
  await setAddOns(container, businessId, created.id, input.addOns)
  return event(container, businessId, created.id)
}

export async function updateEvent(
  container: MedusaContainer,
  businessId: string,
  id: string,
  update: { title?: string; status?: string; addOns?: { variant_id: string; kind: TicketingAddOnKind }[] },
): Promise<TicketingEvent> {
  const current = await event(container, businessId, id)
  await service(container).updateTicketingEvents({
    id,
    ...(update.title ? { title: update.title } : {}),
    ...(update.status ? { status: oneOf(EVENT_STATUSES, update.status, "status") } : {}),
  })
  if (update.addOns) await setAddOns(container, businessId, id, update.addOns)
  if (update.title) await container.resolve(Modules.PRODUCT).updateProducts(current.product_id, { title: update.title })
  return event(container, businessId, id)
}

/** People already sold or held in a session, and per ticket type. */
async function usedPeople(db: SqlDatabase, businessId: string, sessionId: string): Promise<{ total: number; byType: Map<string, number> }> {
  const { rows } = await db.raw(
    `select r.ticket_type_id, sum(r.people)::int as people from ticketing_reservation r join ticketing_hold h on h.id = r.hold_id
      where r.session_id = ? and r.business_id = ? and r.deleted_at is null and (r.status = 'sold' or (r.status = 'refunded' and not r.restocked) or (r.status = 'held' and (h.status = 'confirmed' or (h.status = 'held' and h.expires_at > now()))))
      group by r.ticket_type_id`,
    [sessionId, businessId],
  )
  const byType = new Map(rows.map((r) => [text(r, "ticket_type_id"), int(r, "people")]))
  return { total: [...byType.values()].reduce((a, b) => a + b, 0), byType }
}

function validDates(startsAt: Date, endsAt: Date, salesCloseAt: Date | null): void {
  if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime()) || endsAt <= startsAt) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "ends_at must be after starts_at.")
  }
  if (salesCloseAt && (Number.isNaN(salesCloseAt.getTime()) || salesCloseAt > endsAt)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "sales_close_at must be before the session ends.")
  }
}

export async function createSession(
  container: MedusaContainer,
  businessId: string,
  eventId: string,
  input: { startsAt: Date; endsAt: Date; capacity: number; salesCloseAt: Date | null },
): Promise<TicketingSession> {
  await event(container, businessId, eventId)
  validDates(input.startsAt, input.endsAt, input.salesCloseAt)
  const created = await service(container).createTicketingSessions({
    business_id: businessId,
    event_id: eventId,
    starts_at: input.startsAt,
    ends_at: input.endsAt,
    capacity: input.capacity,
    sales_close_at: input.salesCloseAt,
  })
  return session(ticketingDb(container), businessId, created.id)
}

export async function session(db: SqlDatabase, businessId: string, id: string): Promise<TicketingSession> {
  const { rows } = await db.raw(`select * from ticketing_session where id = ? and business_id = ? and deleted_at is null`, [id, businessId])
  if (!rows[0]) throw notFound("This session")
  return sessionJson(rows[0])
}

export async function updateSession(
  container: MedusaContainer,
  businessId: string,
  id: string,
  update: { startsAt?: Date; endsAt?: Date; capacity?: number; salesCloseAt?: Date | null; status?: string },
): Promise<TicketingSession> {
  const db = ticketingDb(container)
  const current = await session(db, businessId, id)
  const startsAt = update.startsAt ?? new Date(current.starts_at)
  const endsAt = update.endsAt ?? new Date(current.ends_at)
  const salesCloseAt = update.salesCloseAt === undefined ? (current.sales_close_at ? new Date(current.sales_close_at) : null) : update.salesCloseAt
  validDates(startsAt, endsAt, salesCloseAt)
  if (update.capacity !== undefined && update.capacity < (await usedPeople(db, businessId, id)).total) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Capacity cannot drop below the places already sold or held.")
  }
  await service(container).updateTicketingSessions({
    id,
    starts_at: startsAt,
    ends_at: endsAt,
    sales_close_at: salesCloseAt,
    ...(update.capacity !== undefined ? { capacity: update.capacity } : {}),
    ...(update.status ? { status: oneOf(["scheduled", "cancelled"] as const, update.status, "status") } : {}),
  })
  return session(db, businessId, id)
}

async function ticketType(container: MedusaContainer, businessId: string, id: string): Promise<TicketingTicketType> {
  const { rows } = await ticketingDb(container).raw(
    `select t.id, s.event_id from ticketing_ticket_type t join ticketing_session s on s.id = t.session_id where t.id = ? and t.business_id = ? and t.deleted_at is null`,
    [id, businessId],
  )
  if (!rows[0]) throw notFound("This ticket type")
  const found = (await event(container, businessId, text(rows[0], "event_id"))).ticket_types.find((t) => t.id === id)
  if (!found) throw notFound("This ticket type")
  return found
}

async function assertUpgradeTargets(db: SqlDatabase, businessId: string, sessionId: string, ids: string[]): Promise<void> {
  if (!ids.length) return
  const { rows } = await db.raw(`select id from ticketing_ticket_type where id in (${placeholders(ids)}) and session_id = ? and business_id = ? and deleted_at is null`, [...ids, sessionId, businessId])
  if (rows.length !== new Set(ids).size) throw notFound("An upgrade target in this session")
}

export async function createTicketType(
  container: MedusaContainer,
  businessId: string,
  sessionId: string,
  input: { sectionId: string; name: string; kind: string; priceMinor: number; admits: number; allotment: number; refundPolicy: string; upgradeTo: string[] },
): Promise<TicketingTicketType> {
  const db = ticketingDb(container)
  const { rows } = await db.raw(
    `select s.id, e.product_id, e.venue_id from ticketing_session s join ticketing_event e on e.id = s.event_id where s.id = ? and s.business_id = ? and s.deleted_at is null`,
    [sessionId, businessId],
  )
  if (!rows[0]) throw notFound("This session")
  const productId = text(rows[0], "product_id")
  const section = await db.raw(`select id from ticketing_section where id = ? and venue_id = ? and business_id = ? and deleted_at is null`, [input.sectionId, text(rows[0], "venue_id"), businessId])
  if (!section.rows[0]) throw notFound("This section")
  await assertUpgradeTargets(db, businessId, sessionId, input.upgradeTo)
  const kind = oneOf(TICKET_KINDS, input.kind, "kind")
  const policy = oneOf(POLICIES, input.refundPolicy, "refund_policy")
  const region = await defaultRegion(container)

  // The variant's option value must be unique on the product, and a product
  // serves every session of its event, so the value carries the session id.
  const value = `${input.name} (${sessionId})`
  const product = await container.resolve(Modules.PRODUCT).retrieveProduct(productId, { relations: ["options", "options.values"] })
  const option = (product.options ?? []).find((o) => o.title === TICKET_OPTION)
  if (!option) throw new Error(`Event product ${productId} has no ${TICKET_OPTION} option`)
  // Medusa 2.23 keeps a per-product subset of an option's values, so the new
  // value is created and linked to this product in one step.
  if (!(option.values ?? []).some((v) => v.value === value)) {
    await setProductProductOptionsWorkflow(container).run({
      input: { product_id: productId, update: [{ product_option_id: option.id, add: [{ value }] }] },
    })
  }
  const { result } = await createProductVariantsWorkflow(container).run({
    input: {
      product_variants: [
        {
          product_id: productId,
          title: input.name,
          options: { [TICKET_OPTION]: value },
          manage_inventory: false,
          prices: [{ currency_code: region.currencyCode, amount: input.priceMinor / 100 }],
        },
      ],
    },
  })
  const variant = result[0]
  if (!variant) throw new Error("The ticket type's variant was not created")
  const created = await service(container).createTicketingTicketTypes({
    business_id: businessId,
    session_id: sessionId,
    section_id: input.sectionId,
    product_variant_id: variant.id,
    name: input.name,
    kind,
    admits: kind === "group" ? input.admits : 1,
    allotment: input.allotment,
    refund_policy: policy,
    upgrade_to: { ids: input.upgradeTo },
  })
  await container.resolve("link").create({ [TICKETING_MODULE]: { ticketing_ticket_type_id: created.id }, [Modules.PRODUCT]: { product_variant_id: variant.id } })
  return ticketType(container, businessId, created.id)
}

export async function updateTicketType(
  container: MedusaContainer,
  businessId: string,
  id: string,
  update: { name?: string; priceMinor?: number; allotment?: number; refundPolicy?: string; upgradeTo?: string[] },
): Promise<TicketingTicketType> {
  const db = ticketingDb(container)
  const current = await ticketType(container, businessId, id)
  if (update.allotment !== undefined && update.allotment < ((await usedPeople(db, businessId, current.session_id)).byType.get(id) ?? 0)) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "The allotment cannot drop below the places already sold or held.")
  }
  if (update.upgradeTo) await assertUpgradeTargets(db, businessId, current.session_id, update.upgradeTo)
  await service(container).updateTicketingTicketTypes({
    id,
    ...(update.name ? { name: update.name } : {}),
    ...(update.allotment !== undefined ? { allotment: update.allotment } : {}),
    ...(update.refundPolicy ? { refund_policy: oneOf(POLICIES, update.refundPolicy, "refund_policy") } : {}),
    ...(update.upgradeTo ? { upgrade_to: { ids: update.upgradeTo } } : {}),
  })
  if (update.priceMinor !== undefined || update.name) {
    const region = await defaultRegion(container)
    await updateProductVariantsWorkflow(container).run({
      input: {
        selector: { id: current.variant_id },
        update: {
          ...(update.name ? { title: update.name } : {}),
          ...(update.priceMinor !== undefined ? { prices: [{ currency_code: region.currencyCode, amount: update.priceMinor / 100 }] } : {}),
        },
      },
    })
  }
  return ticketType(container, businessId, id)
}

// ------------------------------------------------------------------ promoters

function promoterJson(row: Record<string, unknown>): TicketingPromoter {
  return {
    id: text(row, "id"),
    name: text(row, "name"),
    contact_email: nullableText(row, "contact_email"),
    tracking_code: text(row, "tracking_code"),
    commission_bps: row.commission_bps === null || row.commission_bps === undefined ? null : int(row, "commission_bps"),
    created_at: date(row, "created_at").toISOString(),
  }
}

export async function promoters(db: SqlDatabase, businessId: string): Promise<TicketingPromoter[]> {
  const { rows } = await db.raw(`select * from ticketing_promoter where business_id = ? and deleted_at is null order by name`, [businessId])
  return rows.map(promoterJson)
}

export async function promoter(db: SqlDatabase, businessId: string, id: string): Promise<TicketingPromoter> {
  const { rows } = await db.raw(`select * from ticketing_promoter where id = ? and business_id = ? and deleted_at is null`, [id, businessId])
  if (!rows[0]) throw ticketingError(MedusaError.Types.NOT_FOUND, "promoter_unknown", "This promoter was not found.")
  return promoterJson(rows[0])
}

export type PromoterInput = { name?: string; contact_email?: string | null; tracking_code?: string; commission_bps?: number | null }

function checkPromoter(input: PromoterInput): void {
  if (input.tracking_code !== undefined && !/^[a-z0-9-]{3,40}$/.test(input.tracking_code)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "tracking_code must be 3 to 40 lowercase letters, digits or hyphens.")
  }
  if (input.commission_bps !== undefined && input.commission_bps !== null && (!Number.isSafeInteger(input.commission_bps) || input.commission_bps < 0 || input.commission_bps > 10_000)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "commission_bps must be a whole number from 0 to 10000.")
  }
}

async function codeTaken(db: SqlDatabase, businessId: string, code: string, exceptId?: string): Promise<boolean> {
  const { rows } = await db.raw(`select id from ticketing_promoter where business_id = ? and tracking_code = ? and deleted_at is null and id <> ?`, [businessId, code, exceptId ?? ""])
  return Boolean(rows[0])
}

export async function createPromoter(container: MedusaContainer, businessId: string, input: Required<Pick<PromoterInput, "name" | "tracking_code">> & PromoterInput): Promise<TicketingPromoter> {
  checkPromoter(input)
  const db = ticketingDb(container)
  if (await codeTaken(db, businessId, input.tracking_code)) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Another promoter already uses this tracking code.")
  const created = await service(container).createTicketingPromoters({
    business_id: businessId,
    name: input.name,
    contact_email: input.contact_email ?? null,
    tracking_code: input.tracking_code,
    commission_bps: input.commission_bps ?? null,
  })
  return promoter(db, businessId, created.id)
}

export async function updatePromoter(container: MedusaContainer, businessId: string, id: string, input: PromoterInput): Promise<TicketingPromoter> {
  checkPromoter(input)
  const db = ticketingDb(container)
  await promoter(db, businessId, id)
  if (input.tracking_code && (await codeTaken(db, businessId, input.tracking_code, id))) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Another promoter already uses this tracking code.")
  }
  await service(container).updateTicketingPromoters({ id, ...input })
  return promoter(db, businessId, id)
}

export async function deletePromoter(container: MedusaContainer, businessId: string, id: string): Promise<void> {
  await promoter(ticketingDb(container), businessId, id)
  await service(container).softDeleteTicketingPromoters([id])
}
