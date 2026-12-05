import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"

import type { Entry, VendorRow } from "../modules/marketplace/service"
import { amount, commissionOn, fromMinor, reversalShare, toMinor, type Amount } from "./commission"
import { marketplace, ownersOf } from "./vendors"

// The commission ledger: accrue when an order is placed, reverse what comes
// back on a return or the rest when the order is canceled, and reconcile the
// entries against the order. Writes run under
// a lock per order and skip what is already written, so a redelivered event
// adds nothing. Nothing here pays anyone.

type OrderItem = {
  id: string
  product_id: string | null
  quantity: Amount
  unit_price: Amount
  adjustments?: ({ amount: Amount } | null)[] | null
}
type OrderShape = { id: string; status: string; currency_code: string; items?: (OrderItem | null)[] | null }
type ReturnShape = { id: string; order_id: string; status: string; items?: ({ item_id: string; received_quantity?: Amount } | null)[] | null }

export const PLACED = "placed"
export const CANCELED = "canceled"

const withOrderLock = <T>(container: MedusaContainer, orderId: string, job: () => Promise<T>) =>
  container.resolve(Modules.LOCKING).execute(`commission-order:${orderId}`, job, { timeout: 10 })

async function readOrder(container: MedusaContainer, orderId: string): Promise<OrderShape | null> {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "order",
    fields: ["id", "status", "currency_code", "items.id", "items.product_id", "items.quantity", "items.unit_price", "items.adjustments.amount"],
    filters: { id: orderId },
  })
  return (data[0] as OrderShape | undefined) ?? null
}

/**
 * The net of a line in minor units: its price times quantity, less its
 * promotion adjustments. Prices in this store are tax-exclusive
 * (src/scripts/seed.ts), so this is before tax.
 */
export const lineNetMinor = (item: OrderItem) =>
  toMinor(item.unit_price) * amount(item.quantity) - (item.adjustments ?? []).reduce((sum, a) => sum + toMinor(a?.amount), 0)

export async function entriesFor(container: MedusaContainer, filters: { order_id?: string; vendor_id?: string }): Promise<Entry[]> {
  return (await marketplace(container).listCommissionEntries(filters, { order: { created_at: "ASC" } })) as unknown as Entry[]
}

/** Writes an accrual for every vendor-owned line of a placed order. Returns the entries written now. */
export async function accrueOrder(container: MedusaContainer, orderId: string): Promise<Entry[]> {
  return withOrderLock(container, orderId, async () => {
    const order = await readOrder(container, orderId)
    // A delayed order.placed delivery can arrive after order.canceled.
    // Check under the same lock as cancellation so it cannot miss a new accrual.
    if (!order || order.status === CANCELED) return []
    const items = (order.items ?? []).filter((i): i is OrderItem => Boolean(i?.product_id))
    const owners = await ownersOf(container, items.map((i) => i.product_id!))
    if (!owners.size) return []
    const done = new Set((await entriesFor(container, { order_id: orderId })).filter((e) => e.kind === "accrual").map((e) => e.line_item_id))
    const vendors = new Map(
      ((await marketplace(container).listVendors({ id: [...new Set(owners.values())] })) as unknown as VendorRow[]).map((v) => [v.id, v]),
    )
    const rows = items
      .filter((item) => owners.has(item.product_id!) && !done.has(item.id))
      .map((item) => {
        const vendor = vendors.get(owners.get(item.product_id!)!)!
        const gross = lineNetMinor(item)
        return {
          vendor_id: vendor.id,
          order_id: order.id,
          line_item_id: item.id,
          kind: "accrual" as const,
          reference: PLACED,
          quantity: amount(item.quantity),
          currency_code: order.currency_code,
          gross_amount: fromMinor(gross),
          rate_bps: vendor.commission_rate_bps,
          commission_amount: fromMinor(commissionOn(gross, vendor.commission_rate_bps)),
        }
      })
    if (!rows.length) return []
    return (await marketplace(container).createCommissionEntries(rows)) as unknown as Entry[]
  })
}

type Reversed = { grossMinor: number; commissionMinor: number; quantity: number }

function reversedSoFar(entries: Entry[], lineItemId: string): Reversed {
  const earlier = entries.filter((e) => e.kind === "reversal" && e.line_item_id === lineItemId)
  return {
    grossMinor: -earlier.reduce((sum, e) => sum + toMinor(e.gross_amount), 0),
    commissionMinor: -earlier.reduce((sum, e) => sum + toMinor(e.commission_amount), 0),
    quantity: earlier.reduce((sum, e) => sum + amount(e.quantity), 0),
  }
}

/** A reversal of `quantity` more units of an accrued line, or null when nothing is left to reverse. */
function reversalRow(accrual: Entry, entries: Entry[], quantity: number, reference: string) {
  const share = reversalShare(
    { grossMinor: toMinor(accrual.gross_amount), commissionMinor: toMinor(accrual.commission_amount), quantity: amount(accrual.quantity) },
    reversedSoFar(entries, accrual.line_item_id),
    quantity,
  )
  if (!share.quantity) return null
  return {
    vendor_id: accrual.vendor_id,
    order_id: accrual.order_id,
    line_item_id: accrual.line_item_id,
    kind: "reversal" as const,
    reference,
    quantity: share.quantity,
    currency_code: accrual.currency_code,
    gross_amount: fromMinor(share.grossMinor),
    rate_bps: accrual.rate_bps,
    commission_amount: fromMinor(share.commissionMinor),
  }
}

/** Reverses the commission on what a received return brought back. Returns the entries written now. */
export async function reverseReturn(container: MedusaContainer, returnId: string): Promise<Entry[]> {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "return",
    fields: ["id", "order_id", "status", "items.item_id", "items.received_quantity"],
    filters: { id: returnId },
  })
  const ret = data[0] as ReturnShape | undefined
  if (!ret) return []
  return withOrderLock(container, ret.order_id, async () => {
    const entries = await entriesFor(container, { order_id: ret.order_id })
    const rows = []
    for (const item of ret.items ?? []) {
      const received = amount(item?.received_quantity ?? 0)
      if (!item || received <= 0) continue
      const accrual = entries.find((e) => e.kind === "accrual" && e.line_item_id === item.item_id)
      if (!accrual) continue
      if (entries.some((e) => e.kind === "reversal" && e.line_item_id === item.item_id && e.reference === ret.id)) continue
      const row = reversalRow(accrual, entries, received, ret.id)
      if (row) rows.push(row)
    }
    if (!rows.length) return []
    return (await marketplace(container).createCommissionEntries(rows)) as unknown as Entry[]
  })
}

/**
 * Reverses everything still accrued on a canceled order (order.canceled).
 * Returns the entries written now; a redelivered event writes nothing.
 */
export async function reverseCanceledOrder(container: MedusaContainer, orderId: string): Promise<Entry[]> {
  return withOrderLock(container, orderId, async () => {
    const order = await readOrder(container, orderId)
    if (!order || order.status !== "canceled") return []
    const entries = await entriesFor(container, { order_id: orderId })
    const rows = []
    for (const accrual of entries.filter((e) => e.kind === "accrual")) {
      if (entries.some((e) => e.kind === "reversal" && e.line_item_id === accrual.line_item_id && e.reference === CANCELED)) continue
      const left = amount(accrual.quantity) - reversedSoFar(entries, accrual.line_item_id).quantity
      const row = left > 0 ? reversalRow(accrual, entries, left, CANCELED) : null
      if (row) rows.push(row)
    }
    if (!rows.length) return []
    return (await marketplace(container).createCommissionEntries(rows)) as unknown as Entry[]
  })
}

export type VendorTotals = { vendor_id: string; gross: number; commission: number; vendor_net: number }
export type Reconciliation = { order_id: string; balanced: boolean; vendors: VendorTotals[]; discrepancies: string[] }

/** Totals per vendor and every way the ledger disagrees with the order and its received returns. */
export async function reconcileOrder(container: MedusaContainer, orderId: string): Promise<Reconciliation> {
  const order = await readOrder(container, orderId)
  const entries = await entriesFor(container, { order_id: orderId })
  const discrepancies: string[] = []
  if (!order) return { order_id: orderId, balanced: entries.length === 0, vendors: [], discrepancies: entries.length ? ["ledger entries for an order that does not exist"] : [] }

  const items = new Map((order.items ?? []).filter((i): i is OrderItem => Boolean(i)).map((i) => [i.id, i]))
  for (const accrual of entries.filter((e) => e.kind === "accrual")) {
    const item = items.get(accrual.line_item_id)
    if (!item) discrepancies.push(`accrual ${accrual.id} names a line the order does not have`)
    else if (lineNetMinor(item) !== toMinor(accrual.gross_amount) || amount(item.quantity) !== amount(accrual.quantity)) {
      discrepancies.push(`line ${item.id} no longer matches its accrual`)
    } else if (toMinor(accrual.commission_amount) !== commissionOn(toMinor(accrual.gross_amount), accrual.rate_bps)) {
      discrepancies.push(`accrual ${accrual.id} commission does not follow from its rate`)
    }
  }

  const { data: returns } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "return",
    fields: ["id", "items.item_id", "items.received_quantity"],
    filters: { order_id: orderId },
  })
  const receivedByLine = new Map<string, number>()
  for (const ret of returns as ReturnShape[]) {
    for (const item of ret.items ?? []) {
      if (item) receivedByLine.set(item.item_id, (receivedByLine.get(item.item_id) ?? 0) + amount(item.received_quantity ?? 0))
    }
  }
  for (const accrual of entries.filter((e) => e.kind === "accrual")) {
    const reversed = entries.filter((e) => e.kind === "reversal" && e.line_item_id === accrual.line_item_id).reduce((sum, e) => sum + amount(e.quantity), 0)
    const expected = order.status === "canceled" ? amount(accrual.quantity) : Math.min(receivedByLine.get(accrual.line_item_id) ?? 0, amount(accrual.quantity))
    const why = order.status === "canceled" ? "on a canceled order" : "received back"
    if (reversed !== expected) discrepancies.push(`line ${accrual.line_item_id}: ${reversed} reversed, ${expected} ${why}`)
  }

  const totals = new Map<string, { gross: number; commission: number }>()
  for (const e of entries) {
    const t = totals.get(e.vendor_id) ?? { gross: 0, commission: 0 }
    t.gross += toMinor(e.gross_amount)
    t.commission += toMinor(e.commission_amount)
    totals.set(e.vendor_id, t)
  }
  const vendors = [...totals].map(([vendor_id, t]) => ({
    vendor_id,
    gross: fromMinor(t.gross),
    commission: fromMinor(t.commission),
    vendor_net: fromMinor(t.gross - t.commission),
  }))
  return { order_id: orderId, balanced: discrepancies.length === 0, vendors, discrepancies }
}
