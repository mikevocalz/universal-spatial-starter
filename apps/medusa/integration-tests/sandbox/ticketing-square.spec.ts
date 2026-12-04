// Box-office sales against the real Square Sandbox: a Sandbox card nonce is
// charged, the server reads the payment back from Square, and only then are
// tickets issued; a declined nonce issues nothing; a refund goes through
// Square before the ticket is revoked.
//
// Label: Square Sandbox. Not part of `pnpm test`: run
// scripts/ticketing-sandbox-acceptance.sh, which reads the Sandbox seller
// credentials from the macOS Keychain (service square-sandbox). Without them
// the suite fails at the start instead of passing.
import { asValue } from "@medusajs/framework/awilix"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"

import { getHold } from "../../src/modules/ticketing/capacity"
import { createSquareApi } from "../../src/modules/square-sync/api"
import { createSquareSandboxPayments, type SquareAccess } from "../../src/modules/ticketing/square-payments"
import type { SqlDatabase } from "../../src/modules/ticketing/sql"
import { seedStore } from "../../src/scripts/seed"
import { seedTicketing, type TicketingSeedResult } from "../../src/scripts/seed-ticketing"
import { SQUARE_SYNC_API } from "../../src/square-sync"
import { adminSession, refused, type Headers } from "../helpers"

jest.setTimeout(240 * 1000)

const BUSINESS = process.env.TICKETING_SANDBOX_BUSINESS_ID?.trim() ?? ""
const TOKEN = process.env.SQUARE_SANDBOX_ACCESS_TOKEN?.trim() ?? ""
const LOCATION = process.env.SQUARE_SANDBOX_LOCATION_ID?.trim() ?? ""
if (!TOKEN || !LOCATION || !BUSINESS) {
  throw new Error("Square Sandbox credentials are missing: run scripts/ticketing-sandbox-acceptance.sh")
}

// The box office takes the card through the Square POS payments
// (src/square-box-office.ts): the business's Square binding, its mapped
// location and the POS's Square client. In production the client gets the
// merchant's OAuth token from Payload's Square host; here a Square client is
// registered under SQUARE_SYNC_API with the Sandbox seller's token, and the
// binding rows are written as the OAuth connect would leave them.
const access: SquareAccess = async (businessId) => {
  if (businessId !== BUSINESS) throw new Error("This Sandbox seller belongs to another business")
  return { accessToken: TOKEN, locationId: LOCATION }
}

// Square's documented Sandbox source ids
// (https://developer.squareup.com/docs/devtools/sandbox/payments).
const NONCE_OK = "cnon:card-nonce-ok"
const NONCE_DECLINED = "cnon:card-nonce-declined"

medusaIntegrationTestRunner({
  env: {},
  testSuite: ({ api, getContainer }) => {
    describe("box office on the Square Sandbox", () => {
      let seeded: TicketingSeedResult
      let staff: Headers

      beforeEach(async () => {
        await seedStore(getContainer())
        seeded = await seedTicketing(getContainer(), BUSINESS)
        const db = getContainer().resolve<SqlDatabase>(ContainerRegistrationKeys.PG_CONNECTION)
        getContainer().register(SQUARE_SYNC_API, asValue(createSquareApi({ getAccessToken: async () => TOKEN })))
        await db.raw(`insert into square_binding (id, organization_id, merchant_id, environment, state, connected_at) values ('sqbind_sandbox', ?, 'SANDBOX_SELLER', 'sandbox', 'active', now())`, [BUSINESS])
        await db.raw(
          `insert into square_location_map (id, binding_id, square_location_id, stock_location_id, inventory_direction) values ('sqloc_sandbox', 'sqbind_sandbox', ?, ?, 'none')`,
          [LOCATION, seeded.stockLocationId],
        )
        staff = await adminSession(getContainer(), "sandbox-door@atelier.test")
        const [user] = await getContainer().resolve(Modules.USER).listUsers({ email: "sandbox-door@atelier.test" })
        await db.raw(`insert into square_pos_staff (id, organization_id, user_id, role) values ('sqstaff_sandbox', ?, ?, 'manager')`, [BUSINESS, user!.id])
      })

      const workshop = () => seeded.events.find((e) => e.handle === "event-upholstery-workshop")!

      async function hold() {
        const w = workshop()
        return (await api.post("/admin/ticketing/holds", { session_id: w.sessionId, tickets: [{ ticket_type_id: w.ticketTypes["Workshop place"]!.id, quantity: 1 }] }, staff)).data.hold
      }

      it("charges a Sandbox card, verifies the payment with Square and then issues the ticket", async () => {
        const h = await hold()
        const sale = (await api.post(`/admin/ticketing/holds/${h.id}/checkout`, { source_id: NONCE_OK, idempotency_key: `${h.id}-sandbox` }, staff)).data
        expect(sale.square_payment_id).toMatch(/\w+/)
        expect(sale.tickets).toHaveLength(1)

        const payments = createSquareSandboxPayments({ access })
        const payment = await payments.retrieve(BUSINESS, sale.square_payment_id)
        expect(payment).toMatchObject({ status: "COMPLETED", amountMinor: 8500, currencyCode: "usd", referenceId: h.id })

        const refund = (await api.post("/admin/ticketing/refunds", { credential_ids: [sale.tickets[0].credential_id], reason: "Sandbox acceptance" }, staff)).data.refund
        expect(refund.amount_minor).toBe(8500)
        expect((await api.post("/admin/ticketing/admissions", { payload: sale.tickets[0].qr_payload }, staff)).data).toMatchObject({ admitted: false, reason: "revoked" })
      })

      it("issues nothing when Square declines the card", async () => {
        const h = await hold()
        const res = await refused(api.post(`/admin/ticketing/holds/${h.id}/checkout`, { source_id: NONCE_DECLINED, idempotency_key: `${h.id}-declined` }, staff))
        expect(res.status).toBe(422)
        const db = getContainer().resolve<SqlDatabase>(ContainerRegistrationKeys.PG_CONNECTION)
        expect((await getHold(db, BUSINESS, h.id)).status).toBe("held")
        expect(Number((await db.raw(`select count(*)::int as n from ticketing_credential`)).rows[0]?.n)).toBe(0)
      })
    })
  },
})
