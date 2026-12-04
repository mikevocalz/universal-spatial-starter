// Tickets in a Medusa cart: the storefront's bag paid through Stripe, or a
// Square POS cart paid at the box office. Both sell from the same capacity.
//
// 1. POST /store/ticketing/holds holds the tickets for the cart and adds one
//    line per ticket type, tagged with the hold id.
// 2. addToCartWorkflow's validate hook refuses a ticket line without a live
//    hold for that cart (recipe step 10).
// 3. completeCartWorkflow's validate hook confirms the hold before the order
//    is created and payment authorised; the compensation puts it back if
//    payment fails (recipe step 11 does this by wrapping the workflow).
// 4. The order.placed subscriber records the Medusa payment, attaches the
//    order, issues credentials and queues delivery.
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { addToCartWorkflow } from "@medusajs/medusa/core-flows"

import { attachOrder, confirmHold, getHold, holdTickets, recordPayment, releaseHold, ticketingError, unconfirmHold, type Channel, type Hold, type TicketRequest } from "./modules/ticketing/capacity"
import { placeholders, text } from "./modules/ticketing/sql"
import { linkHoldToOrder, ONLINE_HOLD_SECONDS, sessionBusinessId, ticketingDb, ticketTypePrices } from "./ticketing"

export const HOLD_METADATA_KEY = "ticketing_hold_id"

type CartRow = { id: string; region_id: string; currency_code: string; email: string | null; completed: boolean; items: { variant_id: string | null; quantity: number; metadata: Record<string, unknown> | null }[] }

async function cart(container: MedusaContainer, cartId: string, allowCompleted = false): Promise<CartRow> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "cart",
    fields: ["id", "region_id", "currency_code", "email", "completed_at", "items.variant_id", "items.quantity", "items.metadata"],
    filters: { id: cartId },
  })
  const found = data[0]
  if (!found || (found.completed_at && !allowCompleted) || !found.region_id) throw new MedusaError(MedusaError.Types.NOT_FOUND, "This bag was not found.")
  return {
    id: found.id,
    region_id: found.region_id,
    currency_code: found.currency_code,
    email: found.email ?? null,
    completed: Boolean(found.completed_at),
    items: (found.items ?? []).flatMap((item: { variant_id?: string | null; quantity: unknown; metadata?: Record<string, unknown> | null } | null) =>
      item ? [{ variant_id: item.variant_id ?? null, quantity: Number(item.quantity), metadata: item.metadata ?? null }] : [],
    ),
  }
}

/**
 * Holds tickets for a cart and adds them as lines. Online, the cart is the
 * shopper's bag. At the box office it is a Square POS cart built by staff
 * (POST /admin/square-pos/carts): the POS checkout then takes the payment
 * through the merchant's Square binding and completes the cart, and the same
 * completeCart hook and order.placed subscriber sell the tickets. A staff
 * caller passes its business, and a session of another business is not found.
 */
export async function holdForCart(
  container: MedusaContainer,
  input: {
    cartId: string
    sessionId: string
    tickets: TicketRequest[]
    channel?: Channel
    businessId?: string
    staffUserId?: string | null
    holdSeconds?: number
    promoterId?: string | null
    promoterCode?: string | null
  },
): Promise<Hold> {
  const db = ticketingDb(container)
  const bag = await cart(container, input.cartId)
  const businessId = await sessionBusinessId(db, input.sessionId)
  if (input.businessId && input.businessId !== businessId) throw new MedusaError(MedusaError.Types.NOT_FOUND, "This session was not found.")
  // At the box office the cart must be a Square POS cart of the same
  // organization (created through POST /admin/square-pos/carts), so the POS
  // checkout is what pays for these tickets.
  if (input.channel === "box_office") {
    const owned = await db.raw(
      `select c.id from square_pos_cart c join square_binding b on b.id = c.binding_id
        where c.cart_id = ? and b.organization_id = ? and c.deleted_at is null and b.deleted_at is null`,
      [bag.id, businessId],
    )
    if (!owned.rows[0]) throw new MedusaError(MedusaError.Types.NOT_FOUND, "This bag was not found.")
  }
  const promoterId = input.promoterCode ? await promoterByCode(db, businessId, input.promoterCode) : (input.promoterId ?? null)
  const prices = await ticketTypePrices(
    container,
    db,
    input.tickets.map((t) => t.ticketTypeId),
    { id: bag.region_id, currencyCode: bag.currency_code },
  )
  const hold = await holdTickets(db, {
    businessId,
    sessionId: input.sessionId,
    channel: input.channel ?? "online",
    tickets: input.tickets,
    prices,
    holdSeconds: input.holdSeconds ?? ONLINE_HOLD_SECONDS,
    cartId: bag.id,
    staffUserId: input.staffUserId ?? null,
    promoterId,
    email: bag.email,
  })
  try {
    const variants = await variantsOf(db, hold)
    const counts = new Map<string, number>()
    for (const ticket of hold.tickets) counts.set(ticket.ticketTypeId, (counts.get(ticket.ticketTypeId) ?? 0) + 1)
    await addToCartWorkflow(container).run({
      input: {
        cart_id: bag.id,
        items: [...counts].map(([typeId, quantity]) => ({
          variant_id: variants.get(typeId) ?? "",
          quantity,
          metadata: { [HOLD_METADATA_KEY]: hold.id, ticketing_ticket_type_id: typeId },
        })),
      },
    })
  } catch (error) {
    await releaseHold(db, businessId, hold.id)
    throw error
  }
  return hold
}

async function promoterByCode(db: ReturnType<typeof ticketingDb>, businessId: string, code: string): Promise<string> {
  const { rows } = await db.raw(`select id from ticketing_promoter where business_id = ? and tracking_code = ? and deleted_at is null`, [businessId, code.toLowerCase()])
  if (!rows[0]) throw ticketingError(MedusaError.Types.NOT_FOUND, "promoter_unknown", "This promoter link is not valid for this event. Remove the code and try again.")
  return text(rows[0], "id")
}

async function variantsOf(db: ReturnType<typeof ticketingDb>, hold: Hold): Promise<Map<string, string>> {
  const ids = [...new Set(hold.tickets.map((t) => t.ticketTypeId))]
  const { rows } = await db.raw(`select id, product_variant_id from ticketing_ticket_type where id in (${placeholders(ids)})`, ids)
  return new Map(rows.map((row) => [text(row, "id"), text(row, "product_variant_id")]))
}

/** Ticket type ids keyed by their Medusa variant id, for the variants given. */
async function ticketVariants(container: MedusaContainer, variantIds: string[]): Promise<Map<string, string>> {
  const ids = [...new Set(variantIds)]
  if (!ids.length) return new Map()
  const { rows } = await ticketingDb(container).raw(
    `select id, product_variant_id from ticketing_ticket_type where product_variant_id in (${placeholders(ids)}) and deleted_at is null`,
    ids,
  )
  return new Map(rows.map((row) => [text(row, "product_variant_id"), text(row, "id")]))
}

const holdIdOf = (metadata: Record<string, unknown> | null | undefined) => {
  const value = metadata?.[HOLD_METADATA_KEY]
  return typeof value === "string" ? value : null
}

/**
 * addToCartWorkflow validate hook: a ticket variant enters a cart only from
 * POST /store/ticketing/holds, with a live hold for that cart covering
 * exactly that many tickets of that type.
 */
export async function assertTicketLines(
  container: MedusaContainer,
  cartId: string,
  items: { variant_id?: string | null; quantity?: unknown; metadata?: Record<string, unknown> | null }[],
): Promise<void> {
  const tickets = await ticketVariants(container, items.map((i) => i.variant_id ?? "").filter(Boolean))
  if (!tickets.size) return
  const db = ticketingDb(container)
  for (const item of items) {
    const typeId = item.variant_id ? tickets.get(item.variant_id) : undefined
    if (!typeId) continue
    const holdId = holdIdOf(item.metadata)
    const refused = new MedusaError(MedusaError.Types.NOT_ALLOWED, "Tickets are added from the event page, where a place is held for you. Choose the tickets there.")
    if (!holdId) throw refused
    const { rows } = await db.raw(
      `select h.business_id, count(r.id)::int as n from ticketing_hold h join ticketing_reservation r on r.hold_id = h.id
        where h.id = ? and h.cart_id = ? and h.status = 'held' and h.expires_at > now() and r.ticket_type_id = ?
        group by h.business_id`,
      [holdId, cartId, typeId],
    )
    if (!rows[0] || Number(rows[0].n) !== Number(item.quantity)) throw refused
  }
}

export type ConfirmedCartHold = { holdId: string; businessId: string; expiresAt: string }

/**
 * completeCartWorkflow validate hook: confirms every hold behind the cart's
 * ticket lines, after checking the lines still match the holds.
 */
export async function confirmCartTickets(container: MedusaContainer, cartId: string): Promise<ConfirmedCartHold[]> {
  // completeCartWorkflow on a completed cart answers its existing order (the
  // Square POS recovery job relies on this); its holds were confirmed then.
  const bag = await cart(container, cartId, true)
  if (bag.completed) return []
  const tickets = await ticketVariants(container, bag.items.map((i) => i.variant_id ?? "").filter(Boolean))
  const wanted = new Map<string, Map<string, number>>()
  for (const item of bag.items) {
    const typeId = item.variant_id ? tickets.get(item.variant_id) : undefined
    if (!typeId) continue
    const holdId = holdIdOf(item.metadata)
    if (!holdId) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "A ticket in your bag has no held place. Remove it and choose it again.")
    const perType = wanted.get(holdId) ?? new Map<string, number>()
    perType.set(typeId, (perType.get(typeId) ?? 0) + item.quantity)
    wanted.set(holdId, perType)
  }
  if (!wanted.size) return []
  const db = ticketingDb(container)
  const confirmed: ConfirmedCartHold[] = []
  try {
    for (const [holdId, perType] of wanted) {
      const { rows } = await db.raw(`select business_id from ticketing_hold where id = ? and cart_id = ?`, [holdId, cartId])
      if (!rows[0]) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "A ticket in your bag has no held place. Remove it and choose it again.")
      const businessId = text(rows[0], "business_id")
      const before = await getHold(db, businessId, holdId)
      const held = new Map<string, number>()
      for (const t of before.tickets) held.set(t.ticketTypeId, (held.get(t.ticketTypeId) ?? 0) + 1)
      if (held.size !== perType.size || [...perType].some(([type, n]) => held.get(type) !== n)) {
        throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "The tickets in your bag changed. Remove them and choose them again.")
      }
      const { alreadyConfirmed } = await db.transaction((trx) => confirmHold(trx, businessId, holdId))
      if (!alreadyConfirmed) confirmed.push({ holdId, businessId, expiresAt: before.expiresAt.toISOString() })
    }
  } catch (error) {
    await undoCartTickets(container, confirmed)
    throw error
  }
  return confirmed
}

export async function undoCartTickets(container: MedusaContainer, confirmed: ConfirmedCartHold[]): Promise<void> {
  const db = ticketingDb(container)
  for (const c of confirmed) {
    await db.transaction((trx) => unconfirmHold(trx, c.businessId, c.holdId, new Date(c.expiresAt)))
  }
}

/** order.placed: the cart's confirmed holds become sold tickets of this order. */
export async function attachCartOrder(container: MedusaContainer, orderId: string): Promise<number> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "order",
    fields: ["id", "email", "currency_code", "cart.id", "payment_collections.payments.id", "payment_collections.payments.amount"],
    filters: { id: orderId },
  })
  const order = data[0]
  const cartId = order?.cart?.id
  if (!order || !cartId) return 0
  const db = ticketingDb(container)
  const { rows } = await db.raw(`select id, business_id, amount_minor from ticketing_hold where cart_id = ? and status = 'confirmed'`, [cartId])
  if (!rows.length) return 0
  const payment = (order.payment_collections ?? []).flatMap((c: { payments?: ({ id: string } | null)[] | null } | null) => c?.payments ?? []).find((p: { id: string } | null) => p?.id)
  if (!payment?.id) throw new Error(`Order ${orderId} has ticket holds but no payment`)
  for (const row of rows) {
    const holdId = text(row, "id")
    const businessId = text(row, "business_id")
    await db.transaction(async (trx) => {
      await recordPayment(trx, businessId, holdId, {
        provider: "medusa",
        providerPaymentId: payment.id,
        amountMinor: Number(row.amount_minor),
        currencyCode: order.currency_code,
      })
      await attachOrder(trx, businessId, holdId, orderId, order.email ?? null)
    })
    await linkHoldToOrder(container, holdId, orderId)
  }
  return rows.length
}

