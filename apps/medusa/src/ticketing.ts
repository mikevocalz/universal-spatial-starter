// Wiring between the ticketing module and the rest of Medusa: which business
// a staff member works for, server-side prices, box-office payments, and the
// Medusa order a paid sale becomes.
import type { AuthenticatedMedusaRequest } from "@medusajs/framework/http"
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules, QueryContext } from "@medusajs/framework/utils"
import { createOrderPaymentCollectionWorkflow, createOrderWorkflow, markPaymentCollectionAsPaid } from "@medusajs/medusa/core-flows"

import { readMedusaEnv } from "./env"
import { TICKETING_MODULE } from "./modules/ticketing"
import { attachOrder, getHold, type AddOnLine, type Hold, type PriceList } from "./modules/ticketing/capacity"
import { readCredentialKeys, type CredentialKeys } from "./modules/ticketing/credentials"
import type { BoxOfficePayments } from "./modules/ticketing/square-payments"
import { posStaffOrganization, squareBoxOfficePayments } from "./square-box-office"
import { squareSyncDb } from "./square-sync"
import { int, text, type SqlDatabase } from "./modules/ticketing/sql"

/**
 * Container key for a BoxOfficePayments stand-in. Tests register one here;
 * otherwise the box office uses squareBoxOfficePayments (src/square-box-office.ts).
 */
export const BOX_OFFICE_PAYMENTS = "ticketingBoxOfficePayments"

/** Minutes a box-office hold lasts while the card is taken. */
export const BOX_OFFICE_HOLD_SECONDS = 10 * 60
/** Minutes an online hold lasts while the buyer checks out. */
export const ONLINE_HOLD_SECONDS = 15 * 60

export function ticketingDb(container: MedusaContainer): SqlDatabase {
  return container.resolve<SqlDatabase>(ContainerRegistrationKeys.PG_CONNECTION)
}

let keysCache: CredentialKeys | null = null
export function credentialKeys(): CredentialKeys {
  keysCache ??= readCredentialKeys(process.env, readMedusaEnv().strict)
  return keysCache
}

/**
 * A registered implementation (tests), else the Square POS payments over the
 * business's Square binding and merchant token (src/square-box-office.ts),
 * else null while Medusa has no Square client: card sales are then refused.
 */
export function boxOfficePayments(container: MedusaContainer): BoxOfficePayments | null {
  return container.hasRegistration(BOX_OFFICE_PAYMENTS) ? container.resolve<BoxOfficePayments>(BOX_OFFICE_PAYMENTS) : squareBoxOfficePayments(container)
}

/**
 * The business a staff member sells and scans for: the organization of their
 * Square point-of-sale role (square_pos_staff, the same row the POS routes
 * check). Staff with no role, or roles in several organizations, are refused
 * every ticketing route, so a user of one business never acts on another's
 * events.
 */
export async function staffBusinessId(req: AuthenticatedMedusaRequest): Promise<{ businessId: string; userId: string }> {
  const userId = req.auth_context?.actor_type === "user" ? req.auth_context.actor_id : undefined
  if (!userId) throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Sign in as staff to use the box office.")
  const businessId = await posStaffOrganization(squareSyncDb(req.scope), userId)
  if (!businessId) {
    throw new MedusaError(
      MedusaError.Types.FORBIDDEN,
      "Your staff account has no point-of-sale role in one business. Ask a manager to give you a role.",
      "business_not_assigned",
    )
  }
  return { businessId, userId }
}

/** The business that owns a session, for store routes where the buyer has no business. */
export async function sessionBusinessId(db: SqlDatabase, sessionId: string): Promise<string> {
  const { rows } = await db.raw(`select business_id from ticketing_session where id = ? and deleted_at is null`, [sessionId])
  if (!rows[0]) throw new MedusaError(MedusaError.Types.NOT_FOUND, "This session was not found.")
  return text(rows[0], "business_id")
}

// Medusa stores amounts in the currency's main unit (seed.ts, STORE.parcel).
// Ticketing works in minor units, like Square. Every currency the store sells
// in (USD) has two decimals.
const MINOR_PER_MAJOR = 100
export const toMinor = (amount: number) => Math.round(amount * MINOR_PER_MAJOR)
export const toMajor = (minor: number) => minor / MINOR_PER_MAJOR

export async function defaultRegion(container: MedusaContainer): Promise<{ id: string; currencyCode: string }> {
  const [store] = await container.resolve(Modules.STORE).listStores({}, { select: ["id", "default_region_id"] })
  if (!store?.default_region_id) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "The store has no default region. Run the store seed first.")
  }
  const region = await container.resolve(Modules.REGION).retrieveRegion(store.default_region_id)
  return { id: region.id, currencyCode: region.currency_code }
}

/** Calculated prices of these variants in a region, in minor units, keyed by variant id. */
export async function variantPrices(container: MedusaContainer, variantIds: string[], region: { id: string; currencyCode: string }): Promise<Map<string, number>> {
  if (!variantIds.length) return new Map()
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "product_variant",
    fields: ["id", "calculated_price.calculated_amount", "calculated_price.currency_code"],
    filters: { id: variantIds },
    context: { calculated_price: QueryContext({ region_id: region.id, currency_code: region.currencyCode }) },
  })
  // calculated_price is a Query context field, absent from the generated
  // ProductVariant type, so each row is read as unknown and narrowed.
  const rows: unknown[] = data
  const prices = new Map<string, number>()
  for (const row of rows) {
    if (typeof row !== "object" || row === null || !("id" in row) || typeof row.id !== "string" || !("calculated_price" in row)) continue
    const price = row.calculated_price
    const amount = typeof price === "object" && price !== null && "calculated_amount" in price ? price.calculated_amount : undefined
    if (typeof amount === "number") prices.set(row.id, toMinor(amount))
  }
  return prices
}

/** Server-side prices for ticket types, from their linked variants. */
export async function ticketTypePrices(container: MedusaContainer, db: SqlDatabase, ticketTypeIds: string[], region: { id: string; currencyCode: string }): Promise<PriceList> {
  const ids = [...new Set(ticketTypeIds)]
  if (!ids.length) return new Map()
  const { rows } = await db.raw(
    `select id, product_variant_id from ticketing_ticket_type where id in (${ids.map(() => "?").join(", ")}) and deleted_at is null`,
    ids,
  )
  const variantOf = new Map(rows.map((row) => [text(row, "id"), text(row, "product_variant_id")]))
  const prices = await variantPrices(container, [...variantOf.values()], region)
  const list = new Map<string, { unitAmountMinor: number; currencyCode: string }>()
  for (const [typeId, variantId] of variantOf) {
    const amount = prices.get(variantId)
    if (amount !== undefined) list.set(typeId, { unitAmountMinor: amount, currencyCode: region.currencyCode })
  }
  return list
}

export async function addOnPrices(container: MedusaContainer, lines: { variantId: string; quantity: number }[], region: { id: string; currencyCode: string }): Promise<AddOnLine[]> {
  const prices = await variantPrices(container, [...new Set(lines.map((l) => l.variantId))], region)
  return lines.map((line) => {
    const amount = prices.get(line.variantId)
    if (amount === undefined) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This add-on has no price in this region yet.")
    return { variantId: line.variantId, quantity: line.quantity, unitAmountMinor: amount }
  })
}

async function ticketLines(db: SqlDatabase, hold: Hold): Promise<{ variant_id: string; title: string; quantity: number; unit_price: number; metadata: Record<string, string> }[]> {
  const typeIds = [...new Set(hold.tickets.map((t) => t.ticketTypeId))]
  const { rows } = await db.raw(
    `select id, product_variant_id, name from ticketing_ticket_type where id in (${typeIds.map(() => "?").join(", ")})`,
    typeIds,
  )
  const types = new Map(rows.map((row) => [text(row, "id"), { variantId: text(row, "product_variant_id"), name: text(row, "name") }]))
  return hold.tickets.map((ticket) => {
    const type = types.get(ticket.ticketTypeId)
    if (!type) throw new Error(`Ticket type ${ticket.ticketTypeId} is missing`)
    return {
      variant_id: type.variantId,
      title: type.name,
      quantity: 1,
      unit_price: toMajor(ticket.unitAmountMinor),
      metadata: { ticketing_hold_id: hold.id, ticketing_reservation_id: ticket.id },
    }
  })
}

/** An order created earlier for this hold, found by the metadata it was created with. */
async function existingOrderFor(db: SqlDatabase, holdId: string): Promise<string | null> {
  const { rows } = await db.raw(`select id from "order" where metadata->>'ticketing_hold_id' = ? and deleted_at is null order by created_at limit 1`, [holdId])
  return rows[0] ? text(rows[0], "id") : null
}

export async function boxOfficeSalesChannelId(container: MedusaContainer): Promise<string | undefined> {
  const channels = await container.resolve(Modules.SALES_CHANNEL).listSalesChannels({ name: BOX_OFFICE_CHANNEL })
  return channels[0]?.id
}

export const BOX_OFFICE_CHANNEL = "ATELIER Box Office"

/**
 * The Medusa order for a confirmed box-office hold, created once. Runs under
 * the hold's lock. The order is looked up by `metadata.ticketing_hold_id`
 * before creating, so a retry after a crash between "order created" and
 * "order attached" finds the first order instead of making a second. The
 * Square payment is recorded on the order's payment collection as paid
 * outside Medusa (Medusa's system provider, as the admin's "mark as paid"
 * does), with the Square payment id in the order metadata.
 */
export async function ensureBoxOfficeOrder(container: MedusaContainer, businessId: string, holdId: string): Promise<Hold> {
  const db = ticketingDb(container)
  const hold = await getHold(db, businessId, holdId)
  if (hold.status !== "confirmed") throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Only a paid sale gets an order.")
  if (hold.orderId) return hold
  const { rows } = await db.raw(`select provider_payment_id, amount_minor from ticketing_payment where hold_id = ?`, [holdId])
  const payment = rows[0]
  if (!payment && hold.amountMinor !== 0) throw new Error(`Hold ${holdId} is confirmed without a payment`)
  const paymentId = payment ? text(payment, "provider_payment_id") : null
  const paid = payment ? int(payment, "amount_minor") : 0

  let orderId = await existingOrderFor(db, holdId)
  if (!orderId) {
    const region = await defaultRegion(container)
    const lines = [
      ...(await ticketLines(db, hold)),
      ...hold.addOns.map((a) => ({
        variant_id: a.variantId,
        title: "Add-on",
        quantity: a.quantity,
        unit_price: toMajor(a.unitAmountMinor),
        metadata: { ticketing_hold_id: hold.id },
      })),
    ]
    const { result } = await createOrderWorkflow(container).run({
      input: {
        region_id: region.id,
        sales_channel_id: await boxOfficeSalesChannelId(container),
        email: hold.email ?? undefined,
        currency_code: hold.currencyCode,
        status: "pending",
        items: lines,
        metadata: { ticketing_hold_id: hold.id, ticketing_channel: "box_office", square_payment_id: paymentId, staff_user_id: hold.staffUserId },
      },
    })
    orderId = result.id
    // A sale of comps only has nothing to pay; Medusa refuses a zero capture.
    const collection = paid > 0 ? (await createOrderPaymentCollectionWorkflow(container).run({ input: { order_id: orderId, amount: toMajor(paid) } })).result[0] : undefined
    if (collection) {
      await markPaymentCollectionAsPaid(container).run({
        input: { payment_collection_id: collection.id, order_id: orderId, captured_by: hold.staffUserId ?? undefined },
      })
    }
  }
  const attached = await db.transaction((trx) => attachOrder(trx, businessId, holdId, orderId, hold.email))
  await linkHoldToOrder(container, holdId, orderId)
  return attached
}

/** The module link from src/links/ticketing-hold-order.ts, created once. */
export async function linkHoldToOrder(container: MedusaContainer, holdId: string, orderId: string): Promise<void> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "ticketing_hold", fields: ["id", "order.id"], filters: { id: holdId } })
  if (data[0]?.order?.id === orderId) return
  await container.resolve(ContainerRegistrationKeys.LINK).create({
    [TICKETING_MODULE]: { ticketing_hold_id: holdId },
    [Modules.ORDER]: { order_id: orderId },
  })
}
