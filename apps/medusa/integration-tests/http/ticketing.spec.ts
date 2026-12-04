// Ticketing and box office against a real Medusa on a throwaway Postgres
// database (medusaIntegrationTestRunner creates and drops it).
//
// Labels: capacity, holds, expiry, credentials, refunds, reports and the
// online checkout run on real Postgres. Square is replaced by StandInSquare
// below (mocked), registered where the box office looks for its payments;
// the real Sandbox run is ticketing-square-sandbox.spec.ts.
import { asValue } from "@medusajs/framework/awilix"
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"

import { sweepTicketHolds } from "../../src/jobs/expire-ticket-holds"
import { TICKETING_MODULE } from "../../src/modules/ticketing"
import { availability, confirmHold, getHold, holdTickets, recordPayment, type PriceList } from "../../src/modules/ticketing/capacity"
import { readCredentialKeys, signCredential } from "../../src/modules/ticketing/credentials"
import { ticketEmailSender } from "../../src/modules/ticket-delivery-email/service"
import { dispatchTicketDeliveries } from "../../src/modules/ticketing/delivery"
import type TicketingModuleService from "../../src/modules/ticketing/service"
import type { BoxOfficePayments, ChargeRequest, SquarePaymentView } from "../../src/modules/ticketing/square-payments"
import type { SqlDatabase } from "../../src/modules/ticketing/sql"
import { SYSTEM_PROVIDER_ID } from "../../src/payment-providers"
import { seedStore, type SeedResult } from "../../src/scripts/seed"
import { seedTicketing, type TicketingSeedResult } from "../../src/scripts/seed-ticketing"
import { BOX_OFFICE_PAYMENTS, credentialKeys } from "../../src/ticketing"
import { adminSession, refused, type Headers } from "../helpers"

jest.setTimeout(240 * 1000)

const BUSINESS = "atelier-test"
const OTHER_BUSINESS = "other-gallery"
const LOCATION = "LOC_SANDBOX"

/**
 * Square, mocked: source "ok" completes, "declined" is declined, "approved"
 * is authorised but never captured, "short" completes for one cent less.
 * Charges are idempotent per key, as Square's are.
 */
class StandInSquare implements BoxOfficePayments {
  readonly provider = "square" as const
  charges: ChargeRequest[] = []
  refunds: { paymentId: string; amountMinor: number }[] = []
  private payments = new Map<string, SquarePaymentView>()
  private byKey = new Map<string, string>()

  async locationId() {
    return LOCATION
  }
  async charge(request: ChargeRequest) {
    if (request.sourceId === "declined") return { kind: "declined" as const, code: "CARD_DECLINED" }
    const existing = this.byKey.get(request.idempotencyKey)
    if (existing) return { kind: "created" as const, paymentId: existing }
    this.charges.push(request)
    const id = `sqpay_${this.charges.length}`
    this.byKey.set(request.idempotencyKey, id)
    this.payments.set(id, {
      id,
      status: request.sourceId === "approved" ? "APPROVED" : "COMPLETED",
      amountMinor: request.amount.amountMinor - (request.sourceId === "short" ? 1 : 0),
      currencyCode: request.amount.currencyCode,
      locationId: LOCATION,
      referenceId: request.referenceId,
      receiptUrl: null,
    })
    return { kind: "created" as const, paymentId: id }
  }
  async retrieve(_businessId: string, paymentId: string) {
    const payment = this.payments.get(paymentId)
    if (!payment) throw new Error(`unknown payment ${paymentId}`)
    return payment
  }
  async refund(request: { paymentId: string; amount: { amountMinor: number } }) {
    this.refunds.push({ paymentId: request.paymentId, amountMinor: request.amount.amountMinor })
    return { kind: "accepted" as const, refundId: `sqref_${this.refunds.length}`, status: "PENDING" }
  }
}

medusaIntegrationTestRunner({
  env: {},
  testSuite: ({ api, getContainer }) => {
    let store: SeedResult
    let seeded: TicketingSeedResult
    let square: StandInSquare
    let staff: Headers
    let otherStaff: Headers
    let db: SqlDatabase

    const container = (): MedusaContainer => getContainer()
    const event = (handle: string) => {
      const found = seeded.events.find((e) => e.handle === handle)
      if (!found) throw new Error(`no seeded event ${handle}`)
      return found
    }
    const launch = () => event("event-spring-collection-launch")
    const workshop = () => event("event-upholstery-workshop")
    const showcase = () => event("event-private-designer-showcase")
    const ticketing = () => container().resolve<TicketingModuleService>(TICKETING_MODULE)
    const prices = (typeId: string, unitAmountMinor = 1000): PriceList => new Map([[typeId, { unitAmountMinor, currencyCode: "usd" }]])
    const count = async (sql: string, bindings: unknown[] = []) => Number((await db.raw(sql, bindings)).rows[0]?.n ?? 0)

    /** A Medusa admin user with a point-of-sale role in one organization (square_pos_staff, from the Square POS module). */
    async function posStaff(email: string, organizationId: string, role = "manager"): Promise<Headers> {
      const headers = await adminSession(container(), email)
      const [user] = await container().resolve(Modules.USER).listUsers({ email })
      await db.raw(`insert into square_pos_staff (id, organization_id, user_id, role) values (?, ?, ?, ?)`, [`sqstaff_${user!.id}_${organizationId}`, organizationId, user!.id, role])
      return headers
    }

    /** The response data, or an error that carries the API's answer instead of Axios's status line. */
    async function ok<T = any>(request: Promise<{ data: T }>): Promise<T> {
      try {
        return (await request).data
      } catch (error) {
        const response = (error as { response?: { status: number; data: unknown } }).response
        if (response) throw new Error(`${response.status} ${JSON.stringify(response.data)}`)
        throw error
      }
    }

    /** A box-office sale through the HTTP routes, as the register makes it. */
    async function sell(sessionId: string, tickets: { ticket_type_id: string; quantity: number; seat_ids?: string[] }[], source = "ok", extra: object = {}) {
      const hold = (await ok(api.post("/admin/ticketing/holds", { session_id: sessionId, tickets, email: "guest@atelier.test", ...extra }, staff))).hold
      const sale = await ok(api.post(`/admin/ticketing/holds/${hold.id}/checkout`, { source_id: source, idempotency_key: `${hold.id}-1` }, staff))
      return { hold, sale }
    }

    beforeEach(async () => {
      store = await seedStore(container())
      seeded = await seedTicketing(container(), BUSINESS)
      square = new StandInSquare()
      container().register(BOX_OFFICE_PAYMENTS, asValue(square))
      db = container().resolve<SqlDatabase>(ContainerRegistrationKeys.PG_CONNECTION)
      staff = await posStaff("door@atelier.test", BUSINESS)
      otherStaff = await posStaff("door@other.test", OTHER_BUSINESS)
    })

    describe("seed", () => {
      it("creates the showroom hall, five events with sessions, and add-ons as ordinary products", async () => {
        expect(seeded.events.map((e) => e.handle)).toEqual([
          "event-spring-collection-launch",
          "event-material-studies-exhibition",
          "event-private-designer-showcase",
          "event-vip-evening",
          "event-upholstery-workshop",
        ])
        const venues = await ticketing().listTicketingVenues({ business_id: BUSINESS })
        expect(venues.map((v) => v.name)).toEqual(["ATELIER Showroom Exhibition Hall"])
        expect(await ticketing().listTicketingSeats({ section_id: seeded.sections.runway })).toHaveLength(30)
        expect(Object.keys(seeded.addOns).sort()).toEqual(["atelier-champagne", "atelier-coat-check", "atelier-event-tote", "atelier-parking"])
        // Recipe links: event to product, ticket type to variant.
        const query = container().resolve(ContainerRegistrationKeys.QUERY)
        const { data } = await query.graph({ entity: "ticketing_ticket_type", fields: ["id", "product_variant.id"], filters: { id: launch().ticketTypes["VIP"]!.id } })
        expect(data[0]?.product_variant?.id).toBe(launch().ticketTypes["VIP"]!.variantId)
      })

      it("lists the seeded events with prices from the store's default region", async () => {
        // Regression: the default region is read from the store record the real seed writes.
        const list = await ok(api.get("/admin/ticketing/events", staff))
        expect(list.count).toBe(5)
        const event = list.events.find((e: { id: string }) => e.id === launch().eventId)
        expect(event.ticket_types.find((t: { name: string }) => t.name === "VIP").price).toEqual({ amount: 12000, currency: "USD" })
        expect((await ok(api.get("/admin/ticketing/venues", staff))).venues).toHaveLength(1)
      })

      it("changes nothing when it runs again", async () => {
        const again = await seedTicketing(container(), BUSINESS)
        expect(again).toEqual(seeded)
        expect(await ticketing().listTicketingSessions({ business_id: BUSINESS })).toHaveLength(5)
      })
    })

    describe("capacity under contention (real Postgres)", () => {
      it("sells the last place exactly once when 20 holds race for it from both channels", async () => {
        const w = workshop()
        await ticketing().updateTicketingSessions({ id: w.sessionId, capacity: 1 })
        const typeId = w.ticketTypes["Workshop place"]!.id
        const attempts = Array.from({ length: 20 }, (_, i) =>
          holdTickets(db, {
            businessId: BUSINESS,
            sessionId: w.sessionId,
            channel: i % 2 ? "online" : "box_office",
            cartId: i % 2 ? `cart_${i}` : null,
            tickets: [{ ticketTypeId: typeId, quantity: 1 }],
            prices: prices(typeId),
            holdSeconds: 600,
          }),
        )
        const results = await Promise.allSettled(attempts)
        const won = results.filter((r) => r.status === "fulfilled")
        const lost = results.filter((r): r is PromiseRejectedResult => r.status === "rejected")
        expect(won).toHaveLength(1)
        expect(lost).toHaveLength(19)
        for (const r of lost) expect(String(r.reason?.message)).toMatch(/Not enough places are left/)
        expect(await count(`select count(*)::int as n from ticketing_reservation where session_id = ? and status = 'held'`, [w.sessionId])).toBe(1)
      })

      it("gives one reserved seat to exactly one of 20 racing holds", async () => {
        const s = showcase()
        const typeId = s.ticketTypes["Reserved seat"]!.id
        const [seat] = await ticketing().listTicketingSeats({ section_id: seeded.sections.runway, row_label: "A", seat_number: "1" })
        const results = await Promise.allSettled(
          Array.from({ length: 20 }, (_, i) =>
            holdTickets(db, {
              businessId: BUSINESS,
              sessionId: s.sessionId,
              channel: i % 2 ? "online" : "box_office",
              tickets: [{ ticketTypeId: typeId, quantity: 1, seatIds: [seat!.id] }],
              prices: prices(typeId),
              holdSeconds: 600,
            }),
          ),
        )
        expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1)
        for (const r of results) if (r.status === "rejected") expect(String(r.reason?.message)).toMatch(/just taken/)
      })

      it("backs the seat rule with a unique index on live reservations", async () => {
        const s = showcase()
        const typeId = s.ticketTypes["Reserved seat"]!.id
        const [seat] = await ticketing().listTicketingSeats({ section_id: seeded.sections.runway, row_label: "B", seat_number: "2" })
        const hold = await holdTickets(db, { businessId: BUSINESS, sessionId: s.sessionId, channel: "box_office", tickets: [{ ticketTypeId: typeId, quantity: 1, seatIds: [seat!.id] }], prices: prices(typeId), holdSeconds: 600 })
        await expect(
          db.raw(
            `insert into ticketing_reservation (id, business_id, hold_id, session_id, ticket_type_id, seat_id, people, unit_amount_minor, status) values ('tres_dup', ?, ?, ?, ?, ?, 1, 0, 'held')`,
            [BUSINESS, hold.id, s.sessionId, typeId, seat!.id],
          ),
        ).rejects.toThrow(/duplicate key|unique/)
      })
    })

    describe("hold expiry", () => {
      it("stops counting a hold the moment it lapses, and the sweep job marks it expired", async () => {
        const w = workshop()
        await ticketing().updateTicketingSessions({ id: w.sessionId, capacity: 1 })
        const typeId = w.ticketTypes["Workshop place"]!.id
        const t0 = new Date()
        const first = await holdTickets(db, { businessId: BUSINESS, sessionId: w.sessionId, channel: "online", tickets: [{ ticketTypeId: typeId, quantity: 1 }], prices: prices(typeId), holdSeconds: 60, now: t0 })
        const before = new Date(t0.getTime() + 30_000)
        await expect(
          holdTickets(db, { businessId: BUSINESS, sessionId: w.sessionId, channel: "box_office", tickets: [{ ticketTypeId: typeId, quantity: 1 }], prices: prices(typeId), holdSeconds: 60, now: before }),
        ).rejects.toThrow(/Not enough places/)
        expect((await availability(db, BUSINESS, w.sessionId, before))[0]!.remainingTickets).toBe(0)
        const after = new Date(t0.getTime() + 61_000)
        expect((await availability(db, BUSINESS, w.sessionId, after))[0]!.remainingTickets).toBe(1)

        const swept = await sweepTicketHolds(container(), after)
        expect(swept.expired).toBe(1)
        const lapsed = await getHold(db, BUSINESS, first.id)
        expect(lapsed.status).toBe("expired")
        expect(lapsed.tickets.map((t) => t.status)).toEqual(["released"])

        const second = await holdTickets(db, { businessId: BUSINESS, sessionId: w.sessionId, channel: "box_office", tickets: [{ ticketTypeId: typeId, quantity: 1 }], prices: prices(typeId), holdSeconds: 60, now: after })
        expect(second.status).toBe("held")
      })

      it("refuses to charge a box-office hold that has run out", async () => {
        const typeId = launch().ticketTypes["General admission"]!.id
        const hold = (await ok(api.post("/admin/ticketing/holds", { session_id: launch().sessionId, tickets: [{ ticket_type_id: typeId, quantity: 1 }] }, staff))).hold
        await db.raw(`update ticketing_hold set expires_at = now() - interval '1 second' where id = ?`, [hold.id])
        const res = await refused(api.post(`/admin/ticketing/holds/${hold.id}/checkout`, { source_id: "ok", idempotency_key: "a" }, staff))
        expect(res.status).toBe(400)
        expect(res.data.message).toMatch(/run out and no card was charged/)
        expect(res.data.code).toBe("hold_expired")
        expect(square.charges).toHaveLength(0)
      })
    })

    describe("box-office sale", () => {
      it("issues tickets and creates one Medusa order only after Square completes the payment", async () => {
        const ga = launch().ticketTypes["General admission"]!.id
        const { hold, sale } = await sell(launch().sessionId, [{ ticket_type_id: ga, quantity: 2 }], "ok", {
          add_ons: [{ variant_id: seeded.addOns["atelier-parking"]!.variantId, quantity: 1 }],
        })
        // $45 x 2 + $25 parking, priced by the server from Medusa.
        expect(hold.amount_minor).toBe(11500)
        expect(square.charges[0]!.amount).toEqual({ amountMinor: 11500, currencyCode: "usd" })
        expect(square.charges[0]!.referenceId).toBe(hold.id)
        expect(sale.hold.status).toBe("confirmed")
        expect(sale.tickets).toHaveLength(2)
        expect(sale.tickets[0].qr_payload).toMatch(/^ATQ1\./)

        const order = (await api.get(`/admin/orders/${sale.order_id}?fields=id,metadata,total,payment_status,*items`, staff)).data.order
        expect(order.metadata.ticketing_hold_id).toBe(hold.id)
        expect(order.metadata.square_payment_id).toBe(sale.square_payment_id)
        expect(order.total).toBe(115)
        expect(order.items).toHaveLength(3)
        expect(order.payment_status).toBe("captured")
        expect(await count(`select count(*)::int as n from ticketing_delivery where hold_id = ? and status = 'pending'`, [hold.id])).toBe(1)
      })

      it("returns the same sale for a repeated or concurrent checkout of one hold", async () => {
        const ga = launch().ticketTypes["General admission"]!.id
        const hold = (await ok(api.post("/admin/ticketing/holds", { session_id: launch().sessionId, tickets: [{ ticket_type_id: ga, quantity: 1 }] }, staff))).hold
        const body = { source_id: "ok", idempotency_key: "tap-1" }
        const [a, b] = await Promise.all([
          api.post(`/admin/ticketing/holds/${hold.id}/checkout`, body, staff),
          api.post(`/admin/ticketing/holds/${hold.id}/checkout`, body, staff),
        ])
        const again = await api.post(`/admin/ticketing/holds/${hold.id}/checkout`, { source_id: "ok", idempotency_key: "tap-2" }, staff)
        expect(new Set([a.data.order_id, b.data.order_id, again.data.order_id]).size).toBe(1)
        expect(square.charges).toHaveLength(1)
        expect(await count(`select count(*)::int as n from "order" where metadata->>'ticketing_hold_id' = ?`, [hold.id])).toBe(1)
        expect(await count(`select count(*)::int as n from ticketing_credential c join ticketing_reservation r on r.id = c.reservation_id where r.hold_id = ?`, [hold.id])).toBe(1)
      })

      it.each([
        ["declined", 422, /card was declined \(CARD_DECLINED\)/],
        ["approved", 422, /has not completed this payment/],
        ["short", 422, /has not completed this payment/],
      ])("issues no ticket and no order when the payment is %s", async (source, status, message) => {
        const ga = launch().ticketTypes["General admission"]!.id
        const hold = (await ok(api.post("/admin/ticketing/holds", { session_id: launch().sessionId, tickets: [{ ticket_type_id: ga, quantity: 1 }] }, staff))).hold
        const res = await refused(api.post(`/admin/ticketing/holds/${hold.id}/checkout`, { source_id: source, idempotency_key: "x" }, staff))
        expect(res.status).toBe(status)
        expect(res.data.message).toMatch(message)
        expect(await count(`select count(*)::int as n from ticketing_credential where session_id = ?`, [launch().sessionId])).toBe(0)
        expect(await count(`select count(*)::int as n from ticketing_payment where hold_id = ?`, [hold.id])).toBe(0)
        expect(await count(`select count(*)::int as n from "order" where metadata->>'ticketing_hold_id' = ?`, [hold.id])).toBe(0)
        expect((await getHold(db, BUSINESS, hold.id)).status).toBe("held")
        // A completed payment that does not match the sale is given back.
        if (source === "short") expect(square.refunds).toHaveLength(1)
      })

      it("finishes a paid sale whose worker stopped before the order was created", async () => {
        const ga = launch().ticketTypes["General admission"]!.id
        const hold = (await ok(api.post("/admin/ticketing/holds", { session_id: launch().sessionId, tickets: [{ ticket_type_id: ga, quantity: 1 }] }, staff))).hold
        await db.transaction(async (trx) => {
          await confirmHold(trx, BUSINESS, hold.id)
          await recordPayment(trx, BUSINESS, hold.id, { provider: "square", providerPaymentId: "sqpay_crash", amountMinor: hold.amount_minor, currencyCode: "usd" })
        })
        await db.raw(`update ticketing_hold set updated_at = now() - interval '5 minutes' where id = ?`, [hold.id])
        const swept = await sweepTicketHolds(container())
        expect(swept.completed).toBe(1)
        const after = await getHold(db, BUSINESS, hold.id)
        expect(after.orderId).toBeTruthy()
        expect(after.tickets.map((t) => t.status)).toEqual(["sold"])
        expect((await sweepTicketHolds(container())).completed).toBe(0)
      })
    })

    describe("admission", () => {
      it("admits a ticket once and refuses reuse, forged codes and other sessions", async () => {
        const ga = launch().ticketTypes["General admission"]!.id
        const { sale } = await sell(launch().sessionId, [{ ticket_type_id: ga, quantity: 1 }])
        const payload: string = sale.tickets[0].qr_payload

        const first = (await api.post("/admin/ticketing/admissions", { payload, session_id: launch().sessionId }, staff)).data
        expect(first).toMatchObject({ admitted: true, admits: 1 })
        const second = (await api.post("/admin/ticketing/admissions", { payload }, staff)).data
        expect(second).toMatchObject({ admitted: false, reason: "already_admitted" })
        expect(second.admitted_at).toBeTruthy()

        const [head, , sig] = [payload.split(".").slice(0, 2).join("."), payload.split(".")[2], payload.split(".")[3]]
        const edited = Buffer.from(JSON.stringify({ c: sale.tickets[0].credential_id, s: workshop().sessionId, b: BUSINESS })).toString("base64url")
        expect((await api.post("/admin/ticketing/admissions", { payload: `${head}.${edited}.${sig}` }, staff)).data).toMatchObject({ admitted: false, reason: "invalid" })

        const foreignKeys = readCredentialKeys({ TICKETING_CREDENTIAL_KEYS: `k1:${Buffer.alloc(32, 7).toString("base64")}` }, true)
        const forged = signCredential(foreignKeys, { credentialId: sale.tickets[0].credential_id, sessionId: launch().sessionId, businessId: BUSINESS })
        expect((await api.post("/admin/ticketing/admissions", { payload: forged }, staff)).data).toMatchObject({ admitted: false, reason: "invalid" })

        const { sale: other } = await sell(launch().sessionId, [{ ticket_type_id: ga, quantity: 1 }])
        expect((await api.post("/admin/ticketing/admissions", { payload: other.tickets[0].qr_payload, session_id: workshop().sessionId }, staff)).data).toMatchObject({
          admitted: false,
          reason: "wrong_session",
        })
      })

      it("admits a group ticket for all of its people with one scan", async () => {
        const exhibition = event("event-material-studies-exhibition")
        const { sale } = await sell(exhibition.sessionId, [{ ticket_type_id: exhibition.ticketTypes["Group of six"]!.id, quantity: 1 }])
        expect((await api.post("/admin/ticketing/admissions", { payload: sale.tickets[0].qr_payload }, staff)).data).toMatchObject({ admitted: true, admits: 6 })
      })
    })

    describe("refunds", () => {
      it("refunds through Square, revokes the ticket and returns its place to sale (restock)", async () => {
        const w = workshop()
        const typeId = w.ticketTypes["Workshop place"]!.id
        const { sale } = await sell(w.sessionId, [{ ticket_type_id: typeId, quantity: 2 }])
        const left = async () => (await api.get(`/admin/ticketing/sessions/${w.sessionId}/availability`, staff)).data.ticket_types[0].remaining_tickets
        expect(await left()).toBe(14)

        const refund = (await api.post("/admin/ticketing/refunds", { credential_ids: [sale.tickets[0].credential_id], reason: "Cannot attend" }, staff)).data.refund
        expect(refund.amount_minor).toBe(8500)
        expect(square.refunds).toEqual([{ paymentId: sale.square_payment_id, amountMinor: 8500 }])
        expect(await left()).toBe(15)
        expect((await api.post("/admin/ticketing/admissions", { payload: sale.tickets[0].qr_payload }, staff)).data).toMatchObject({ admitted: false, reason: "revoked" })
        expect((await api.post("/admin/ticketing/admissions", { payload: sale.tickets[1].qr_payload }, staff)).data).toMatchObject({ admitted: true })

        const twice = await refused(api.post("/admin/ticketing/refunds", { credential_ids: [sale.tickets[0].credential_id], reason: "again" }, staff))
        expect(twice.status).toBe(400)
        expect(square.refunds).toHaveLength(1)
      })

      it("keeps a no_restock ticket's place out of sale and refuses non-refundable comps", async () => {
        const l = launch()
        const [seat] = await ticketing().listTicketingSeats({ section_id: seeded.sections.runway, row_label: "C", seat_number: "5" })
        const vip = l.ticketTypes["VIP"]!.id
        const { sale } = await sell(l.sessionId, [{ ticket_type_id: vip, quantity: 1, seat_ids: [seat!.id] }])
        const vipLeft = async () =>
          (await api.get(`/admin/ticketing/sessions/${l.sessionId}/availability`, staff)).data.ticket_types.find((t: { id: string }) => t.id === vip).remaining_tickets
        const before = await vipLeft()
        await api.post("/admin/ticketing/refunds", { credential_ids: [sale.tickets[0].credential_id], reason: "Changed plans" }, staff)
        expect(await vipLeft()).toBe(before)
        // The seat stays taken too.
        await expect(
          holdTickets(db, { businessId: BUSINESS, sessionId: l.sessionId, channel: "box_office", tickets: [{ ticketTypeId: vip, quantity: 1, seatIds: [seat!.id] }], prices: prices(vip), holdSeconds: 60 }),
        ).rejects.toThrow(/just taken/)

        const comp = l.ticketTypes["Press and guest list"]!.id
        const { sale: compSale } = await sell(l.sessionId, [{ ticket_type_id: comp, quantity: 1 }])
        const res = await refused(api.post("/admin/ticketing/refunds", { credential_ids: [compSale.tickets[0].credential_id], reason: "x" }, staff))
        expect(res.status).toBe(400)
        expect(res.data.message).toMatch(/non-refundable/)
      })
    })

    describe("upgrades", () => {
      it("upgrades general admission to VIP for the difference, revoking the old ticket", async () => {
        const l = launch()
        const { sale } = await sell(l.sessionId, [{ ticket_type_id: l.ticketTypes["General admission"]!.id, quantity: 1 }])
        const [seat] = await ticketing().listTicketingSeats({ section_id: seeded.sections.runway, row_label: "A", seat_number: "9" })
        const upgrade = (await api.post("/admin/ticketing/upgrades", { credential_id: sale.tickets[0].credential_id, ticket_type_id: l.ticketTypes["VIP"]!.id, seat_id: seat!.id }, staff)).data.hold
        expect(upgrade.amount_minor).toBe(7500)
        const paid = (await api.post(`/admin/ticketing/holds/${upgrade.id}/checkout`, { source_id: "ok", idempotency_key: "up-1" }, staff)).data
        expect((await api.post("/admin/ticketing/admissions", { payload: sale.tickets[0].qr_payload }, staff)).data.message).toMatch(/replaced by an upgrade/)
        expect((await api.post("/admin/ticketing/admissions", { payload: paid.tickets[0].qr_payload }, staff)).data).toMatchObject({ admitted: true })
      })
    })

    describe("isolation between businesses", () => {
      it("answers another business's staff as if the sale did not exist", async () => {
        const ga = launch().ticketTypes["General admission"]!.id
        const { hold, sale } = await sell(launch().sessionId, [{ ticket_type_id: ga, quantity: 1 }])

        expect((await refused(api.get(`/admin/ticketing/holds/${hold.id}`, otherStaff))).status).toBe(404)
        expect((await refused(api.delete(`/admin/ticketing/holds/${hold.id}`, otherStaff))).status).toBe(404)
        expect((await refused(api.post(`/admin/ticketing/holds/${hold.id}/checkout`, { source_id: "ok", idempotency_key: "z" }, otherStaff))).status).toBe(404)
        expect((await refused(api.post("/admin/ticketing/holds", { session_id: launch().sessionId, tickets: [{ ticket_type_id: ga, quantity: 1 }] }, otherStaff))).status).toBe(404)
        expect((await refused(api.get(`/admin/ticketing/sessions/${launch().sessionId}/availability`, otherStaff))).status).toBe(404)
        expect((await refused(api.post("/admin/ticketing/refunds", { credential_ids: [sale.tickets[0].credential_id], reason: "x" }, otherStaff))).status).toBe(404)
        expect((await api.post("/admin/ticketing/admissions", { payload: sale.tickets[0].qr_payload }, otherStaff)).data).toMatchObject({ admitted: false, reason: "invalid" })
        expect((await api.get("/admin/ticketing/reports?group_by=event", otherStaff)).data.rows).toEqual([])
        // The genuine ticket still admits at its own venue.
        expect((await api.post("/admin/ticketing/admissions", { payload: sale.tickets[0].qr_payload }, staff)).data.admitted).toBe(true)
      })

      it("refuses staff with no point-of-sale role, or roles in several businesses", async () => {
        const unassigned = await adminSession(container(), "temp@atelier.test")
        const res = await refused(api.get(`/admin/ticketing/reports`, unassigned))
        expect(res.status).toBe(403)
        expect(res.data.code).toBe("business_not_assigned")
        const both = await posStaff("both@atelier.test", BUSINESS)
        const [user] = await container().resolve(Modules.USER).listUsers({ email: "both@atelier.test" })
        await db.raw(`insert into square_pos_staff (id, organization_id, user_id, role) values ('sqstaff_both_other', ?, ?, 'cashier')`, [OTHER_BUSINESS, user!.id])
        expect((await refused(api.get(`/admin/ticketing/reports`, both))).status).toBe(403)
      })

      it("rejects at the database a row whose business differs from its parent's", async () => {
        const ga = launch().ticketTypes["General admission"]!.id
        await expect(
          db.raw(
            `insert into ticketing_hold (id, business_id, session_id, channel, status, expires_at, currency_code, amount_minor) values ('thold_x', ?, ?, 'box_office', 'held', now(), 'usd', 0)`,
            [OTHER_BUSINESS, launch().sessionId],
          ),
        ).rejects.toThrow(/foreign key/)
        expect(ga).toBeTruthy()
      })
    })

    describe("reports", () => {
      it("reports sales and admissions by event, staff, location and channel", async () => {
        const ga = launch().ticketTypes["General admission"]!.id
        const { sale } = await sell(launch().sessionId, [{ ticket_type_id: ga, quantity: 3 }])
        await api.post("/admin/ticketing/admissions", { payload: sale.tickets[0].qr_payload }, staff)
        await api.post("/admin/ticketing/refunds", { credential_ids: [sale.tickets[1].credential_id], reason: "x" }, staff)

        const byEvent = (await api.get("/admin/ticketing/reports?group_by=event", staff)).data.rows
        expect(byEvent).toEqual([
          expect.objectContaining({ key: launch().eventId, label: "Spring collection launch", tickets_sold: 3, tickets_refunded: 1, tickets_admitted: 1, gross_minor: 13500, refunded_minor: 4500 }),
        ])
        const [user] = await container().resolve(Modules.USER).listUsers({ email: "door@atelier.test" })
        expect((await api.get("/admin/ticketing/reports?group_by=staff", staff)).data.rows[0].key).toBe(user!.id)
        expect((await api.get("/admin/ticketing/reports?group_by=location", staff)).data.rows[0].key).toBe(seeded.stockLocationId)
        expect((await api.get("/admin/ticketing/reports?group_by=channel", staff)).data.rows[0].key).toBe("box_office")
        expect((await api.get("/admin/ticketing/reports?group_by=venue", staff)).data.rows[0].key).toBe(seeded.venueId)
      })
    })

    describe("catalogue and promoters", () => {
      it("lets staff build a venue, event, session and ticket type, then sell from it", async () => {
        const venue = (
          await api.post(
            "/admin/ticketing/venues",
            {
              name: "Studio annex",
              time_zone: "America/New_York",
              sections: [
                { name: "Floor", kind: "general_admission", capacity: 40 },
                { name: "Bench", kind: "reserved", rows: ["A"], seats_per_row: 4 },
              ],
            },
            staff,
          )
        ).data.venue
        expect(venue.sections.map((x: { seat_count: number }) => x.seat_count)).toEqual([0, 4])
        const event = (await api.post("/admin/ticketing/events", { venue_id: venue.id, title: "Lighting talk", kind: "workshop", status: "on_sale" }, staff)).data.event
        const starts = new Date(Date.now() + 7 * 86_400_000)
        const session = (
          await api.post(`/admin/ticketing/events/${event.id}/sessions`, { starts_at: starts.toISOString(), ends_at: new Date(starts.getTime() + 7_200_000).toISOString(), capacity: 40 }, staff)
        ).data.session
        const floor = venue.sections.find((x: { kind: string }) => x.kind === "general_admission")
        const type = (
          await ok(api.post(`/admin/ticketing/sessions/${session.id}/ticket-types`, { section_id: floor.id, name: "Seat at the talk", kind: "general_admission", price_minor: 2500, allotment: 40 }, staff))
        ).ticket_type
        expect(type.price).toEqual({ amount: 2500, currency: "USD" })

        const read = (await api.get(`/admin/ticketing/events/${event.id}`, staff)).data.event
        expect(read.sessions).toHaveLength(1)
        expect(read.ticket_types.map((t: { name: string }) => t.name)).toEqual(["Seat at the talk"])
        const { sale } = await sell(session.id, [{ ticket_type_id: type.id, quantity: 2 }])
        expect(sale.tickets).toHaveLength(2)
        expect(square.charges.at(-1)!.amount.amountMinor).toBe(5000)

        const updated = (await api.post(`/admin/ticketing/ticket-types/${type.id}`, { price_minor: 3000 }, staff)).data.ticket_type
        expect(updated.price.amount).toBe(3000)
        const shrink = await refused(api.post(`/admin/ticketing/sessions/${session.id}`, { capacity: 1 }, staff))
        expect(shrink.status).toBe(400)
        // Another business sees none of it.
        expect((await refused(api.get(`/admin/ticketing/events/${event.id}`, otherStaff))).status).toBe(404)
        expect((await api.get("/admin/ticketing/venues", otherStaff)).data.venues).toEqual([])
      })

      it("shows the seat map, the attendee list and the sales list", async () => {
        const s = showcase()
        const [seat] = await ticketing().listTicketingSeats({ section_id: seeded.sections.runway, row_label: "B", seat_number: "7" })
        const { sale } = await sell(s.sessionId, [{ ticket_type_id: s.ticketTypes["Reserved seat"]!.id, quantity: 1, seat_ids: [seat!.id] }])
        const map = (await api.get(`/admin/ticketing/sessions/${s.sessionId}/seats`, staff)).data
        const states = map.sections[0].seats
        expect(states).toHaveLength(30)
        expect(states.find((x: { id: string }) => x.id === seat!.id).state).toBe("sold")
        expect(states.filter((x: { state: string }) => x.state === "available")).toHaveLength(29)

        const people = (await api.get(`/admin/ticketing/sessions/${s.sessionId}/attendees?q=guest@atelier.test`, staff)).data
        expect(people.count).toBe(1)
        expect(people.attendees[0]).toMatchObject({ credential_id: sale.tickets[0].credential_id, seat: { row: "B", number: "7" }, status: "active", channel: "box_office" })

        const list = (await api.get(`/admin/ticketing/sales?session_id=${s.sessionId}&channel=box_office`, staff)).data
        expect(list.sales.map((h: { id: string }) => h.id)).toEqual([sale.hold.id])
      })

      it("credits sales to a promoter by tracking code or id and reports the commission", async () => {
        const promoter = (await api.post("/admin/ticketing/promoters", { name: "Studio Nord", tracking_code: "studio-nord", commission_bps: 1000 }, staff)).data.promoter
        expect((await refused(api.post("/admin/ticketing/promoters", { name: "Copy", tracking_code: "studio-nord" }, staff))).status).toBe(400)
        const ga = launch().ticketTypes["General admission"]!.id
        await sell(launch().sessionId, [{ ticket_type_id: ga, quantity: 2 }], "ok", { promoter_id: promoter.id })
        const other = (await api.post("/admin/ticketing/promoters", { name: "Elsewhere", tracking_code: "elsewhere" }, otherStaff)).data.promoter
        const res = await refused(api.post("/admin/ticketing/holds", { session_id: launch().sessionId, tickets: [{ ticket_type_id: ga, quantity: 1 }], promoter_id: other.id }, staff))
        expect(res.status).toBe(404)
        expect(res.data.code).toBe("promoter_unknown")

        const rows = (await api.get("/admin/ticketing/reports?group_by=promoter", staff)).data.rows
        expect(rows).toEqual([expect.objectContaining({ key: promoter.id, label: "Studio Nord", tickets_sold: 2, gross_minor: 9000, commission_minor: 900 })])
      })
    })

    describe("online checkout", () => {
      const storeHeaders = () => ({ headers: { "x-publishable-api-key": store.publishableKeys.web } })

      it.each(["closed", "cancelled"])("shows no bookable tickets for a %s session", async (status) => {
        const w = workshop()
        const typeId = w.ticketTypes["Workshop place"]!.id
        const route = `/store/ticketing/sessions/${w.sessionId}/availability`
        await ticketing().updateTicketingSessions({ id: w.sessionId, capacity: 2 })
        expect((await ok(api.get(route, storeHeaders()))).ticket_types).toContainEqual({ id: typeId, remaining_tickets: 2 })
        await ticketing().updateTicketingSessions(status === "closed"
          ? { id: w.sessionId, sales_close_at: new Date(Date.now() - 60_000) }
          : { id: w.sessionId, status: "cancelled" })
        expect((await ok(api.get(route, storeHeaders()))).ticket_types).toContainEqual({ id: typeId, remaining_tickets: 0 })
        const staffView = await ok(api.get(`/admin/ticketing/sessions/${w.sessionId}/availability`, staff))
        expect(staffView.ticket_types).toContainEqual({ id: typeId, remaining_people: 2, remaining_tickets: 2 })

        const cart = (await ok(api.post("/store/carts", { region_id: store.regionId }, storeHeaders()))).cart
        const hold = await refused(api.post("/store/ticketing/holds", {
          cart_id: cart.id, session_id: w.sessionId, tickets: [{ ticket_type_id: typeId, quantity: 1 }],
        }, storeHeaders()))
        expect(hold.data.code).toBe("sales_closed")
      })

      it("adds box-office tickets only to a Square POS cart of the staff member's business", async () => {
        const w = workshop()
        const typeId = w.ticketTypes["Workshop place"]!.id
        const cart = (await api.post("/store/carts", { region_id: store.regionId }, storeHeaders())).data.cart
        const body = { session_id: w.sessionId, cart_id: cart.id, tickets: [{ ticket_type_id: typeId, quantity: 1 }] }
        // A shopper's cart is not a POS cart.
        expect((await refused(api.post("/admin/ticketing/holds", body, staff))).status).toBe(404)

        await db.raw(
          `insert into square_binding (id, organization_id, merchant_id, environment, state, connected_at) values ('sqbind_t1', ?, 'MERCHANT_T1', 'sandbox', 'active', now())`,
          [BUSINESS],
        )
        await db.raw(`insert into square_pos_cart (id, binding_id, cart_id, square_location_id, created_by) values ('sqcart_t1', 'sqbind_t1', ?, 'LOC_T1', 'staff')`, [cart.id])
        expect((await refused(api.post("/admin/ticketing/holds", body, otherStaff))).status).toBe(404)

        const hold = (await ok(api.post("/admin/ticketing/holds", body, staff))).hold
        expect(hold).toMatchObject({ channel: "box_office", cart_id: cart.id, status: "held" })
        const lines = (await api.get(`/store/carts/${cart.id}`, storeHeaders())).data.cart.items
        expect(lines).toEqual([expect.objectContaining({ variant_id: w.ticketTypes["Workshop place"]!.variantId, quantity: 1 })])
      })

      it("sells from the same capacity as the box office and issues tickets on order.placed", async () => {
        const w = workshop()
        await ticketing().updateTicketingSessions({ id: w.sessionId, capacity: 2 })
        const typeId = w.ticketTypes["Workshop place"]!.id
        const checkAvailability = async (remaining: number) => {
          const data = await ok(api.get(`/store/ticketing/sessions/${w.sessionId}/availability`, storeHeaders()))
          expect(data.ticket_types).toContainEqual({ id: typeId, remaining_tickets: remaining })
        }
        await checkAvailability(2)

        const cart = (await api.post("/store/carts", { region_id: store.regionId, email: "online@atelier.test" }, storeHeaders())).data.cart
        // A ticket variant cannot be added without a hold.
        const direct = await refused(api.post(`/store/carts/${cart.id}/line-items`, { variant_id: w.ticketTypes["Workshop place"]!.variantId, quantity: 1 }, storeHeaders()))
        expect(direct.status).toBe(400)

        const unknownCode = await refused(api.post("/store/ticketing/holds", { cart_id: cart.id, session_id: w.sessionId, tickets: [{ ticket_type_id: typeId, quantity: 1 }], promoter_code: "nobody" }, storeHeaders()))
        expect(unknownCode.data.code).toBe("promoter_unknown")
        const promoter = (await api.post("/admin/ticketing/promoters", { name: "Online partner", tracking_code: "online-partner" }, staff)).data.promoter
        const hold = (
          await api.post("/store/ticketing/holds", { cart_id: cart.id, session_id: w.sessionId, tickets: [{ ticket_type_id: typeId, quantity: 1 }], promoter_code: "online-partner" }, storeHeaders())
        ).data.hold
        expect(hold.channel).toBe("online")
        expect(hold.promoter_id).toBe(promoter.id)
        await checkAvailability(1)
        // The box office sells the other place; the session is then full for both channels.
        await sell(w.sessionId, [{ ticket_type_id: typeId, quantity: 1 }])
        await checkAvailability(0)
        expect((await refused(api.post("/admin/ticketing/holds", { session_id: w.sessionId, tickets: [{ ticket_type_id: typeId, quantity: 1 }] }, staff))).data.message).toMatch(/Not enough places/)

        const collection = (await api.post("/store/payment-collections", { cart_id: cart.id }, storeHeaders())).data.payment_collection
        await api.post(`/store/payment-collections/${collection.id}/payment-sessions`, { provider_id: SYSTEM_PROVIDER_ID }, storeHeaders())
        const completed = (await api.post(`/store/carts/${cart.id}/complete`, {}, storeHeaders())).data
        expect(completed.type).toBe("order")
        expect(completed.order.total).toBe(85)
        // order.placed reaches the subscriber through the Postgres event bus;
        // poll as commerce.spec.ts does for the delivery-slot subscriber.
        let sold = await getHold(db, BUSINESS, hold.id)
        for (let i = 0; i < 80 && !sold.orderId; i++) {
          await new Promise((r) => setTimeout(r, 250))
          sold = await getHold(db, BUSINESS, hold.id)
        }
        expect(sold.status).toBe("confirmed")
        expect(sold.orderId).toBe(completed.order.id)
        expect(sold.tickets.map((t) => t.status)).toEqual(["sold"])
        expect(await count(`select count(*)::int as n from ticketing_credential where order_id = ?`, [completed.order.id])).toBe(1)
        expect(await count(`select count(*)::int as n from ticketing_payment where hold_id = ? and provider = 'medusa'`, [hold.id])).toBe(1)

        // Delivery hand-off: pending until a sender is registered, then sent with signed QR payloads.
        const keys = credentialKeys()
        expect((await dispatchTicketDeliveries(db, keys, null)).waiting).toBeGreaterThanOrEqual(1)
        // The registered sender is the Resend email path (src/modules/ticket-delivery-email);
        // a stand-in Resend client records each email instead of calling Resend.
        const emails: { to: string[]; subject: string; text: string; idempotencyKey: string }[] = []
        const resend = {
          emails: {
            send: async (mail: { to: string[]; subject: string; text: string }, options: { idempotencyKey: string }) => {
              emails.push({ ...mail, idempotencyKey: options.idempotencyKey })
              return { data: { id: `email_${emails.length}` }, error: null }
            },
          },
        }
        await dispatchTicketDeliveries(db, keys, ticketEmailSender({ apiKey: "re_test", from: "tickets@atelier.test" }, resend))
        const online = emails.find((m) => m.to[0] === "online@atelier.test")
        expect(online?.subject).toBe("ATELIER: Your ticket")
        const code = online!.text.match(/Code: (\S+)/)?.[1]
        expect(code).toMatch(/^ATQ1\./)
        expect(online!.idempotencyKey).toMatch(/^ticket-/)
        expect(await count(`select count(*)::int as n from ticketing_delivery where hold_id = ? and status = 'sent'`, [hold.id])).toBe(1)
        expect((await api.post("/admin/ticketing/admissions", { payload: code }, staff)).data.admitted).toBe(true)
      })

      it("puts the hold back when the cart's payment fails", async () => {
        const w = workshop()
        const typeId = w.ticketTypes["Workshop place"]!.id
        const cart = (await api.post("/store/carts", { region_id: store.regionId, email: "decline@atelier.test" }, storeHeaders())).data.cart
        const hold = (await api.post("/store/ticketing/holds", { cart_id: cart.id, session_id: w.sessionId, tickets: [{ ticket_type_id: typeId, quantity: 1 }] }, storeHeaders())).data.hold
        await api.post(`/admin/regions/${store.regionId}`, { payment_providers: [SYSTEM_PROVIDER_ID, "pp_decline_decline"] }, staff)
        const collection = (await api.post("/store/payment-collections", { cart_id: cart.id }, storeHeaders())).data.payment_collection
        await api.post(`/store/payment-collections/${collection.id}/payment-sessions`, { provider_id: "pp_decline_decline" }, storeHeaders())
        const result = await api.post(`/store/carts/${cart.id}/complete`, {}, storeHeaders()).catch((e: { response: { status: number; data: unknown } }) => e.response)
        expect(result.data).not.toHaveProperty("order")
        const back = await getHold(db, BUSINESS, hold.id)
        expect(back.status).toBe("held")
        expect(await count(`select count(*)::int as n from ticketing_credential where session_id = ?`, [w.sessionId])).toBe(0)
      })
    })
  },
})
