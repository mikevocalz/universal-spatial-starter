// GET /store/identity/orders/:id/status: delivery tracking, returns and
// exchanges for one of the signed-in customer's orders (Prompt 3, M5).
// Medusa's store order routes allow `fulfillments` but not their labels
// (where tracking numbers live), `returns` or `exchanges` in `fields`
// (@medusajs/medusa dist/api/store/orders/query-config.js,
// allowedStoreOrderExtraFields), so the account screens read them here. An
// order that is not the caller's answers 404, the same as one that does not
// exist.
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"

type Row = {
  id: string
  customer_id?: string | null
  fulfillments?: {
    id: string
    created_at: string
    shipped_at?: string | null
    delivered_at?: string | null
    canceled_at?: string | null
    labels?: { tracking_number?: string | null; tracking_url?: string | null }[] | null
  }[] | null
  returns?: { id: string; status: string; created_at: string; items?: ({ item_id: string } & Quantity)[] | null }[] | null
  exchanges?: { id: string; created_at: string; canceled_at?: string | null; additional_items?: ({ title?: string | null } & Quantity)[] | null }[] | null
}

type Quantity = { quantity?: unknown; raw_quantity?: { value?: unknown } | null }

/** Order quantities are big numbers (@medusajs/order dist/models/return-item.js); the raw value is selected with them. */
const quantity = (row: Quantity): number => Number(row.raw_quantity?.value ?? row.quantity ?? 0)

/** A tracking link only when it is a well-formed https URL of sane length: the storefront opens it. */
function safeUrl(value: string | null | undefined): string | null {
  if (!value || value.length > 2048) return null
  try {
    return new URL(value).protocol === "https:" ? value : null
  } catch {
    return null
  }
}

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "customer_id",
      "fulfillments.id",
      "fulfillments.created_at",
      "fulfillments.shipped_at",
      "fulfillments.delivered_at",
      "fulfillments.canceled_at",
      "fulfillments.labels.tracking_number",
      "fulfillments.labels.tracking_url",
      "returns.id",
      "returns.status",
      "returns.created_at",
      "returns.items.*",
    ],
    filters: { id: req.params.id },
  })
  const order = data[0] as Row | undefined
  if (!order || order.customer_id !== req.auth_context.actor_id) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Order not found")
  // Exchanges are read by their order id: the order's `exchanges` relation came back empty for a requested exchange.
  const { data: exchanges } = await query.graph({
    entity: "order_exchange",
    fields: ["id", "created_at", "canceled_at", "additional_items.*"],
    filters: { order_id: order.id },
  })
  order.exchanges = exchanges as Row["exchanges"]
  res.set("Cache-Control", "no-store")
  res.json({
    fulfillments: (order.fulfillments ?? []).map((f) => ({
      id: f.id,
      created_at: f.created_at,
      shipped_at: f.shipped_at ?? null,
      delivered_at: f.delivered_at ?? null,
      canceled_at: f.canceled_at ?? null,
      tracking: (f.labels ?? []).flatMap((l) => (l.tracking_number ? [{ number: l.tracking_number, url: safeUrl(l.tracking_url) }] : [])),
    })),
    returns: (order.returns ?? []).map((r) => ({ id: r.id, status: r.status, created_at: r.created_at, items: (r.items ?? []).map((i) => ({ item_id: i.item_id, quantity: quantity(i) })) })),
    exchanges: (order.exchanges ?? []).map((e) => ({
      id: e.id,
      created_at: e.created_at,
      canceled_at: e.canceled_at ?? null,
      additional_items: (e.additional_items ?? []).map((i) => ({ title: i.title ?? "", quantity: quantity(i) })),
    })),
  })
}
