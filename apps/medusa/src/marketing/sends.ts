// Abandoned-cart detection, opt-in campaign segments and the dispatch that
// hands marketing sends to the messaging port. Every send is one
// marketing_send row whose (merchant, dedupe_key) is unique, so a cart gets at
// most one reminder and a customer at most one copy of a campaign however
// often detection or dispatch runs.
//
// Consent is checked twice: when a send is created and again right before it
// is enqueued, because a customer can opt out in between. A completed order
// suppresses its cart's pending reminder (src/subscribers/marketing-order-placed.ts),
// and dispatch re-reads the cart so a reminder never goes for a bag that was
// checked out.
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { loyaltyLedger, type LedgerConnection, type LedgerDb } from "../loyalty/ledger"
import { ledgerDb, tablesMissing } from "../loyalty/medusa"
import { requireIdentifier, type LoyaltyProgram } from "../loyalty/policy"
import { hasMarketingConsent } from "./consent"
import { marketingMessagePort } from "./ports"

/** A cart untouched for longer than this is no longer worth a reminder. */
export const ABANDONED_CART_LOOKBACK_MS = 7 * 86_400_000
const BATCH = 200

export type SendRow = {
  id: string
  merchant_id: string
  kind: "abandoned_cart" | "campaign"
  dedupe_key: string
  customer_id: string
  subject_id: string
  status: "pending" | "enqueued" | "suppressed"
  reason: string | null
}

type CartRow = { id: string; customer_id?: string | null; completed_at?: string | null; updated_at: string | Date; items?: ({ id: string } | null)[] | null }

/** Whether a cart is an abandoned, signed-in bag at `now` under the program's threshold. Pure. */
export function isAbandoned(cart: CartRow, afterMinutes: number, now: Date): boolean {
  if (cart.completed_at || !cart.customer_id || !(cart.items ?? []).some(Boolean)) return false
  const idle = now.getTime() - new Date(cart.updated_at).getTime()
  return idle >= afterMinutes * 60_000 && idle <= ABANDONED_CART_LOOKBACK_MS
}

async function insertSend(db: LedgerConnection, row: { merchantId: string; kind: SendRow["kind"]; dedupeKey: string; customerId: string; subjectId: string; sendAfter: Date }): Promise<boolean> {
  const { rows } = await db.raw(
    `insert into marketing_send (merchant_id, kind, dedupe_key, customer_id, subject_id, status, send_after)
     values (?, ?, ?, ?, ?, 'pending', ?) on conflict (merchant_id, dedupe_key) do nothing returning id`,
    [row.merchantId, row.kind, row.dedupeKey, row.customerId, row.subjectId, row.sendAfter],
  )
  return rows.length > 0
}

async function programsWithReminders(db: LedgerDb): Promise<LoyaltyProgram[]> {
  return (await loyaltyLedger(db).listPrograms()).filter((p) => p.enabled && p.abandoned_cart_after_minutes != null)
}

/** Finds abandoned carts and records one pending reminder each, for opted-in customers only. Returns the number created. */
export async function detectAbandonedCarts(container: MedusaContainer, now = new Date()): Promise<number> {
  const db = ledgerDb(container)
  let programs: LoyaltyProgram[]
  try {
    programs = await programsWithReminders(db)
  } catch (error) {
    if (tablesMissing(error)) return 0
    throw error
  }
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  let created = 0
  for (const program of programs) {
    const cutoff = new Date(now.getTime() - program.abandoned_cart_after_minutes! * 60_000)
    const oldest = new Date(now.getTime() - ABANDONED_CART_LOOKBACK_MS)
    const { data } = await query.graph({
      entity: "cart",
      fields: ["id", "customer_id", "completed_at", "updated_at", "items.id"],
      filters: { sales_channel_id: program.sales_channel_id, completed_at: null, updated_at: { $lte: cutoff, $gte: oldest } },
      // Newest first, so a backlog of old bags can never crowd out the ones
      // abandoned since the last run. Already-recorded carts are no-ops.
      pagination: { take: 1000, order: { updated_at: "DESC" } },
    })
    for (const cart of data as CartRow[]) {
      if (!isAbandoned(cart, program.abandoned_cart_after_minutes!, now)) continue
      if (!(await hasMarketingConsent(db, program.merchant_id, cart.customer_id!))) continue
      if (await insertSend(db, {
        merchantId: program.merchant_id, kind: "abandoned_cart", dedupeKey: `abandoned_cart:${cart.id}`,
        customerId: cart.customer_id!, subjectId: cart.id, sendAfter: now,
      })) created++
    }
  }
  return created
}

export type Segment = { tier?: string; min_lifetime_points?: number; members_only?: boolean }

/**
 * The customers a campaign may reach: opted in to this merchant's marketing,
 * and, when asked, active members at or above a tier or lifetime points.
 */
export async function campaignAudience(db: LedgerDb, merchantId: string, segment: Segment): Promise<string[]> {
  requireIdentifier(merchantId, "merchant_id")
  const program = await loyaltyLedger(db).program(merchantId)
  let minPoints = segment.min_lifetime_points ?? 0
  if (segment.tier) {
    const tier = program?.tiers.find((t) => t.code === segment.tier)
    if (!tier) return []
    minPoints = Math.max(minPoints, tier.min_lifetime_points)
  }
  const membersOnly = segment.members_only === true || minPoints > 0
  const { rows } = await db.raw<{ customer_id: string }>(
    `select c.customer_id from marketing_consent c
       left join loyalty_membership m on m.merchant_id = c.merchant_id and m.customer_id = c.customer_id
       left join loyalty_account a on a.merchant_id = c.merchant_id and a.customer_id = c.customer_id
      where c.merchant_id = ? and c.status = 'opted_in'
        and (not ? or m.status = 'active')
        and coalesce(a.lifetime_points, 0) >= ?
      order by c.customer_id limit 10000`,
    [merchantId, membersOnly, minPoints],
  )
  return rows.map((r) => r.customer_id)
}

/** Queues one campaign send per customer in the segment. A repeat queues nobody twice. */
export async function queueCampaign(db: LedgerDb, input: { merchantId: string; campaignId: string; segment: Segment; sendAfter: Date }): Promise<{ audience: number; created: number }> {
  requireIdentifier(input.campaignId, "campaign_id")
  const audience = await campaignAudience(db, input.merchantId, input.segment)
  let created = 0
  for (const customerId of audience) {
    if (await insertSend(db, {
      merchantId: input.merchantId, kind: "campaign", dedupeKey: `campaign:${input.campaignId}:${customerId}`,
      customerId, subjectId: input.campaignId, sendAfter: input.sendAfter,
    })) created++
  }
  return { audience: audience.length, created }
}

/** Suppresses the pending reminder for a cart that became an order. */
export async function suppressRemindersForOrder(container: MedusaContainer, orderId: string): Promise<number> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "order", fields: ["id", "cart.id"], filters: { id: orderId } })
  const cartId = (data[0] as { cart?: { id?: string } | null } | undefined)?.cart?.id
  if (!cartId) return 0
  try {
    const { rows } = await ledgerDb(container).raw(
      `update marketing_send set status = 'suppressed', reason = 'order_completed', updated_at = now()
        where kind = 'abandoned_cart' and subject_id = ? and status = 'pending' returning id`,
      [cartId],
    )
    return rows.length
  } catch (error) {
    if (tablesMissing(error)) return 0
    throw error
  }
}

async function stillEligible(container: MedusaContainer, trx: LedgerConnection, send: SendRow): Promise<string | null> {
  if (!(await hasMarketingConsent(trx, send.merchant_id, send.customer_id))) return "no_consent"
  if (send.kind === "abandoned_cart") {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({ entity: "cart", fields: ["id", "completed_at", "customer_id", "items.id"], filters: { id: send.subject_id } })
    const cart = data[0] as CartRow | undefined
    if (!cart) return "cart_gone"
    if (cart.completed_at) return "order_completed"
    if (cart.customer_id !== send.customer_id) return "cart_changed_owner"
    if (!(cart.items ?? []).some(Boolean)) return "cart_empty"
  }
  return null
}

/**
 * Hands due sends to the messaging port, each in its own transaction with the
 * row locked (SKIP LOCKED lets overlapping runs share the work). Without a
 * registered port nothing leaves pending. Returns what it did.
 */
export async function dispatchMarketingSends(container: MedusaContainer, now = new Date()): Promise<{ enqueued: number; suppressed: number; held: number }> {
  const port = marketingMessagePort(container)
  const db = ledgerDb(container)
  const counts = { enqueued: 0, suppressed: 0, held: 0 }
  let due: { id: string }[]
  try {
    ;({ rows: due } = await db.raw<{ id: string }>(
      `select id::text as id from marketing_send where status = 'pending' and send_after <= ? order by send_after, id limit ?`, [now, BATCH],
    ))
  } catch (error) {
    if (tablesMissing(error)) return counts
    throw error
  }
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  for (const { id } of due) {
    // One failing send (a port error) rolls back only its own transaction and
    // stays pending for the next run; it does not hold up the others.
    await db.transaction(async (trx) => {
      const { rows: [send] } = await trx.raw<SendRow>(
        `select id::text as id, merchant_id, kind, dedupe_key, customer_id, subject_id, status, reason
           from marketing_send where id = ? and status = 'pending' for update skip locked`, [id],
      )
      if (!send) return
      const reason = await stillEligible(container, trx, send)
      if (reason) {
        await trx.raw(`update marketing_send set status = 'suppressed', reason = ?, updated_at = now() where id = ?`, [reason, id])
        counts.suppressed++
        return
      }
      if (!port) {
        counts.held++
        return
      }
      await port.enqueue(trx, { kind: send.kind, merchantId: send.merchant_id, customerId: send.customer_id, subjectId: send.subject_id, occurrenceId: send.dedupe_key })
      await trx.raw(`update marketing_send set status = 'enqueued', reason = null, updated_at = now() where id = ?`, [id])
      counts.enqueued++
    }).catch((error: Error) => {
      counts.held++
      logger.warn(`marketing: send ${id} stays pending: ${error.message}`)
    })
  }
  return counts
}
