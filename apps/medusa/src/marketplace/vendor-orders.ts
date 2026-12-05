import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { createOrderFulfillmentWorkflow } from "@medusajs/medusa/core-flows"

import { amount, fromMinor, toMinor, type Amount } from "./commission"
import { entriesFor } from "./ledger"

// What a vendor sees of an order: only the lines the ledger gave it when the
// order was placed, the address they ship to, and its own commission. Another
// vendor's lines, the customer's email and phone, payments and totals stay out.

type Item = { id: string; title: string; product_id: string | null; variant_id: string | null; quantity: Amount; unit_price: Amount; detail?: { fulfilled_quantity?: Amount } | null }
type Address = { first_name?: string | null; last_name?: string | null; company?: string | null; address_1?: string | null; address_2?: string | null; city?: string | null; province?: string | null; postal_code?: string | null; country_code?: string | null }
type OrderShape = { id: string; display_id: number; status: string; created_at: string; currency_code: string; shipping_address?: Address | null; items?: (Item | null)[] | null }

const notFound = () => new MedusaError(MedusaError.Types.NOT_FOUND, "Order not found.")

async function vendorLines(container: MedusaContainer, vendorId: string, orderId?: string) {
  const entries = await entriesFor(container, { vendor_id: vendorId, ...(orderId ? { order_id: orderId } : {}) })
  const byOrder = new Map<string, typeof entries>()
  for (const e of entries) byOrder.set(e.order_id, [...(byOrder.get(e.order_id) ?? []), e])
  return byOrder
}

function view(order: OrderShape, entries: Awaited<ReturnType<typeof entriesFor>>) {
  const lineIds = new Set(entries.filter((e) => e.kind === "accrual").map((e) => e.line_item_id))
  const gross = entries.reduce((sum, e) => sum + toMinor(e.gross_amount), 0)
  const commission = entries.reduce((sum, e) => sum + toMinor(e.commission_amount), 0)
  const a = order.shipping_address
  return {
    id: order.id,
    display_id: order.display_id,
    status: order.status,
    created_at: order.created_at,
    currency_code: order.currency_code,
    ship_to: a
      ? { first_name: a.first_name, last_name: a.last_name, company: a.company, address_1: a.address_1, address_2: a.address_2, city: a.city, province: a.province, postal_code: a.postal_code, country_code: a.country_code }
      : null,
    items: (order.items ?? [])
      .filter((i): i is Item => Boolean(i && lineIds.has(i.id)))
      .map((i) => ({ id: i.id, title: i.title, product_id: i.product_id, variant_id: i.variant_id, quantity: amount(i.quantity), unit_price: amount(i.unit_price), fulfilled_quantity: amount(i.detail?.fulfilled_quantity ?? 0) })),
    earnings: { gross: fromMinor(gross), commission: fromMinor(commission), vendor_net: fromMinor(gross - commission) },
  }
}

const ORDER_FIELDS = ["id", "display_id", "status", "created_at", "currency_code", "shipping_address.*", "items.id", "items.title", "items.product_id", "items.variant_id", "items.quantity", "items.unit_price", "items.detail.fulfilled_quantity"]

export async function listVendorOrders(container: MedusaContainer, vendorId: string) {
  const byOrder = await vendorLines(container, vendorId)
  if (!byOrder.size) return []
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "order", fields: ORDER_FIELDS, filters: { id: [...byOrder.keys()] } })
  return (data as unknown as OrderShape[]).map((order) => view(order, byOrder.get(order.id)!)).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
}

export async function retrieveVendorOrder(container: MedusaContainer, vendorId: string, orderId: string) {
  const entries = (await vendorLines(container, vendorId, orderId)).get(orderId)
  if (!entries) throw notFound()
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "order", fields: ORDER_FIELDS, filters: { id: orderId } })
  if (!data[0]) throw notFound()
  return view(data[0] as unknown as OrderShape, entries)
}

/** Ships some of the vendor's own lines of an order: a split fulfillment, through Medusa's createOrderFulfillmentWorkflow. */
export async function fulfillVendorLines(
  container: MedusaContainer,
  vendorId: string,
  orderId: string,
  items: { id: string; quantity: number }[],
) {
  const order = await retrieveVendorOrder(container, vendorId, orderId)
  const own = new Map(order.items.map((i) => [i.id, i]))
  if (!items.length) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Choose at least one line to ship.")
  for (const item of items) {
    // Another vendor's line answers as if it did not exist.
    if (!own.has(item.id)) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Line not found on this order.")
  }
  const { result } = await createOrderFulfillmentWorkflow(container).run({ input: { order_id: orderId, items } })
  return { fulfillment_id: (result as { id: string }).id, order: await retrieveVendorOrder(container, vendorId, orderId) }
}
