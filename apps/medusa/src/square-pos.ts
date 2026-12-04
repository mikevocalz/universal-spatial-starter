import {
  addToCartWorkflow,
  completeCartWorkflow,
  createCartWorkflow,
  createPaymentCollectionForCartWorkflow,
  createPaymentSessionsWorkflow,
  deleteLineItemsWorkflow,
  refundPaymentWorkflow,
  updateCartPromotionsWorkflow,
  updateCartWorkflow,
  updateLineItemInCartWorkflow,
  updateRegionsWorkflow,
} from "@medusajs/medusa/core-flows"
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules, PromotionActions } from "@medusajs/framework/utils"

import type { SquarePosCart } from "@acme/commerce/square-pos" with { "resolution-mode": "import" }

import { squarePosProof, SQUARE_POS_PROVIDER_ID } from "./modules/square-pos-payment"
import { toMinorUnits } from "./modules/square-sync/engine"
import { PosError, staffAt, type PosCartSnapshot, type PosDeps, type PosMedusaPorts, type StaffContext } from "./modules/square-sync/pos"
import { newId, type SyncDb } from "./modules/square-sync/sql"
import { squarePosProofKey } from "./square-pos-proof"
import { squareSyncApi, squareSyncDb } from "./square-sync"

// Medusa-side wiring for the point of sale (src/modules/square-sync/pos.ts):
// staff carts on Medusa's cart workflows, and the Medusa order for a paid
// checkout through Medusa's own completeCartWorkflow. Workflows used, all
// from @medusajs/medusa/core-flows 2.23.1:
//   createCartWorkflow, addToCartWorkflow, updateLineItemInCartWorkflow,
//   deleteLineItemsWorkflow, updateCartPromotionsWorkflow, updateCartWorkflow  (staff carts)
//   createPaymentCollectionForCartWorkflow, createPaymentSessionsWorkflow,
//   completeCartWorkflow                                                       (order once paid)
//   refundPaymentWorkflow                                                      (refund made at Square, recorded on the order)
//   updateRegionsWorkflow                                                      (enable the POS provider on a mapped region)

type Container = Pick<MedusaContainer, "resolve" | "hasRegistration">

const CART_FIELDS = [
  "id",
  "region_id",
  "sales_channel_id",
  "currency_code",
  "completed_at",
  "email",
  "customer_id",
  "total",
  "subtotal",
  "item_subtotal",
  "tax_total",
  "discount_total",
  "shipping_total",
  "promotions.code",
  "items.id",
  "items.variant_id",
  "items.product_title",
  "items.variant_title",
  "items.variant_sku",
  "items.quantity",
  "items.unit_price",
  "items.subtotal",
  "items.total",
]

type CartGraph = {
  id: string
  region_id: string
  sales_channel_id: string | null
  currency_code: string
  completed_at: Date | string | null
  email: string | null
  customer_id: string | null
  total: number | string
  subtotal: number | string
  item_subtotal?: number | string
  tax_total: number | string
  discount_total: number | string
  shipping_total: number | string
  promotions?: ({ code: string | null } | null)[] | null
  items?: ({
    id: string
    variant_id: string | null
    product_title: string | null
    variant_title: string | null
    variant_sku: string | null
    quantity: number | string
    unit_price: number | string
    subtotal: number | string
    total: number | string
  } | null)[] | null
}

export async function readCart(container: Container, cartId: string): Promise<PosCartSnapshot | null> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "cart", fields: CART_FIELDS, filters: { id: cartId } })
  const cart = (data as CartGraph[])[0]
  if (!cart) return null
  const currency = cart.currency_code.toUpperCase()
  const minor = (v: number | string | null | undefined) => toMinorUnits(Number(v ?? 0), currency)
  return {
    id: cart.id,
    region_id: cart.region_id,
    sales_channel_id: cart.sales_channel_id,
    currency,
    completed_at: cart.completed_at,
    total: minor(cart.total),
    subtotal: minor(cart.subtotal),
    tax_total: minor(cart.tax_total),
    discount_total: minor(cart.discount_total),
    shipping_total: minor(cart.shipping_total),
    email: cart.email,
    customer_id: cart.customer_id,
    promo_codes: (cart.promotions ?? []).flatMap((p) => (p?.code ? [p.code] : [])),
    lines: (cart.items ?? []).flatMap((i) =>
      i
        ? [
            {
              id: i.id,
              variant_id: i.variant_id,
              product_title: i.product_title ?? "Item",
              variant_title: i.variant_title,
              sku: i.variant_sku,
              quantity: Number(i.quantity),
              unit_price: minor(i.unit_price),
              subtotal: minor(i.subtotal),
              total: minor(i.total),
            },
          ]
        : []
    ),
  }
}

export function posMedusaPorts(container: Container): PosMedusaPorts {
  return {
    getCart: (cartId) => readCart(container, cartId),
    async completeCart({ cartId, checkoutId, squarePaymentIds, amountMinor, currency }) {
      const query = container.resolve(ContainerRegistrationKeys.QUERY)
      const { data } = await query.graph({ entity: "cart", fields: ["id", "completed_at", "payment_collection.id"], filters: { id: cartId } })
      const cart = (data as { id: string; completed_at: string | null; payment_collection?: { id: string } | null }[])[0]
      if (!cart) throw new PosError("not_found", "The cart is gone.")
      if (!cart.completed_at) {
        let collectionId = cart.payment_collection?.id
        if (!collectionId) {
          const { result } = await createPaymentCollectionForCartWorkflow(container as MedusaContainer).run({ input: { cart_id: cartId } })
          collectionId = (result as { id: string }).id
        }
        const proofData = { checkout_id: checkoutId, square_payment_ids: squarePaymentIds, amount_minor: amountMinor, currency }
        await createPaymentSessionsWorkflow(container as MedusaContainer).run({
          input: { payment_collection_id: collectionId, provider_id: SQUARE_POS_PROVIDER_ID, data: { ...proofData, proof: squarePosProof(squarePosProofKey(), proofData) } },
        })
      }
      // Completing a completed cart answers its order (completeCartWorkflow's own idempotency).
      const { result } = await completeCartWorkflow(container as MedusaContainer).run({ input: { id: cartId } })
      return result.id
    },
    async recordRefund({ orderId, amountMinor, currency, note }) {
      const query = container.resolve(ContainerRegistrationKeys.QUERY)
      const { data } = await query.graph({
        entity: "order",
        fields: ["id", "payment_collections.payments.id", "payment_collections.payments.provider_id"],
        filters: { id: orderId },
      })
      const order = (data as { payment_collections?: ({ payments?: ({ id: string; provider_id: string } | null)[] | null } | null)[] | null }[])[0]
      const payment = order?.payment_collections?.flatMap((c) => c?.payments ?? []).find((p) => p?.provider_id === SQUARE_POS_PROVIDER_ID)
      if (!payment) throw new PosError("not_found", "The order has no point-of-sale payment.")
      const minorPerMajor = toMinorUnits(1, currency)
      await refundPaymentWorkflow(container as MedusaContainer).run({ input: { payment_id: payment.id, amount: amountMinor / minorPerMajor, note: note.slice(0, 500) } })
    },
  }
}

/** Everything the point-of-sale engine needs, or a 503-style error when no Square client is available. */
export function posDeps(container: Container): PosDeps {
  const api = squareSyncApi(container)
  if (!api) throw new PosError("square_unavailable", "Square credentials are not available to Medusa.")
  return { db: squareSyncDb(container), api, medusa: posMedusaPorts(container) }
}

// ------------------------------------------------------------------ staff carts

export function cartView(snapshot: PosCartSnapshot, squareLocationId: string, squareCustomerId: string | null): SquarePosCart {
  const money = (amount: number) => ({ amount, currency: snapshot.currency })
  return {
    id: snapshot.id,
    square_location_id: squareLocationId,
    region_id: snapshot.region_id,
    currency: snapshot.currency,
    lines: snapshot.lines.flatMap((l) =>
      l.variant_id
        ? [
            {
              id: l.id,
              variant_id: l.variant_id,
              product_title: l.product_title,
              variant_title: l.variant_title,
              sku: l.sku,
              quantity: l.quantity,
              unit_price: money(l.unit_price),
              total: money(l.total),
            },
          ]
        : []
    ),
    subtotal: money(snapshot.subtotal),
    discount_total: money(snapshot.discount_total),
    tax_total: money(snapshot.tax_total),
    total: money(snapshot.total),
    promo_codes: snapshot.promo_codes,
    customer: snapshot.email || snapshot.customer_id || squareCustomerId ? { customer_id: snapshot.customer_id, email: snapshot.email, square_customer_id: squareCustomerId } : null,
    completed_at: snapshot.completed_at ? new Date(snapshot.completed_at).toISOString() : null,
  }
}

type OwnedCart = { staff: StaffContext; cartId: string; squareLocationId: string; squareCustomerId: string | null }

/** A staff cart the user may change: theirs by organization, not completed, and not in a live checkout. */
async function ownedCart(db: SyncDb, userId: string, cartId: string, need: "sell" | "manual_discount", forWrite: boolean): Promise<OwnedCart> {
  const [row] = await db.query<{ binding_id: string; square_location_id: string; square_customer_id: string | null }>(
    `SELECT binding_id, square_location_id, square_customer_id FROM square_pos_cart WHERE cart_id = $1 AND deleted_at IS NULL`,
    [cartId]
  )
  if (!row) throw new PosError("not_found", "Not found.")
  const staff = await staffAt(db, userId, row.square_location_id, need)
  if (staff.bindingId !== row.binding_id) throw new PosError("not_found", "Not found.")
  if (forWrite) {
    const [live] = await db.query(`SELECT id FROM square_pos_checkout WHERE cart_id = $1 AND status NOT IN ('failed', 'canceled') AND deleted_at IS NULL`, [cartId])
    if (live) throw new PosError("conflict", "This cart is being paid; finish or cancel that checkout first.")
  }
  return { staff, cartId, squareLocationId: row.square_location_id, squareCustomerId: row.square_customer_id }
}

async function answer(container: Container, owned: OwnedCart): Promise<SquarePosCart> {
  const snapshot = await readCart(container, owned.cartId)
  if (!snapshot) throw new PosError("not_found", "Not found.")
  return cartView(snapshot, owned.squareLocationId, owned.squareCustomerId)
}

export async function createPosCart(container: Container, userId: string, squareLocationId: string): Promise<SquarePosCart> {
  const db = squareSyncDb(container)
  const staff = await staffAt(db, userId, squareLocationId, "sell")
  if (!staff.regionId || !staff.salesChannelId) throw new PosError("unsupported", "Set this location's region and sales channel in the Square settings first.")
  const { result } = await createCartWorkflow(container as MedusaContainer).run({ input: { region_id: staff.regionId, sales_channel_id: staff.salesChannelId } })
  await db.query(`INSERT INTO square_pos_cart (id, binding_id, cart_id, square_location_id, created_by) VALUES ($1, $2, $3, $4, $5)`, [
    newId("sqcart"),
    staff.bindingId,
    result.id,
    squareLocationId,
    userId,
  ])
  return answer(container, { staff, cartId: result.id, squareLocationId, squareCustomerId: null })
}

export async function getPosCart(container: Container, userId: string, cartId: string) {
  return answer(container, await ownedCart(squareSyncDb(container), userId, cartId, "sell", false))
}

export async function addPosLine(container: Container, userId: string, cartId: string, variantId: string, quantity: number) {
  const owned = await ownedCart(squareSyncDb(container), userId, cartId, "sell", true)
  // Sold over the counter: the customer takes it, so the line needs no shipping method
  // (requires_shipping on the item wins over the product's shipping profile,
  // @medusajs/core-flows dist/cart/utils/prepare-line-item-data.js).
  await addToCartWorkflow(container as MedusaContainer).run({ input: { cart_id: cartId, items: [{ variant_id: variantId, quantity, requires_shipping: false }] } })
  return answer(container, owned)
}

export async function updatePosLine(container: Container, userId: string, cartId: string, lineId: string, quantity: number) {
  const owned = await ownedCart(squareSyncDb(container), userId, cartId, "sell", true)
  const snapshot = await readCart(container, cartId)
  if (!snapshot?.lines.some((l) => l.id === lineId)) throw new PosError("not_found", "That line is not in this cart.")
  if (quantity === 0) await deleteLineItemsWorkflow(container as MedusaContainer).run({ input: { cart_id: cartId, ids: [lineId] } })
  else await updateLineItemInCartWorkflow(container as MedusaContainer).run({ input: { cart_id: cartId, item_id: lineId, update: { quantity } } })
  return answer(container, owned)
}

export async function changePosPromotion(container: Container, userId: string, cartId: string, code: string, action: "add" | "remove") {
  const owned = await ownedCart(squareSyncDb(container), userId, cartId, "manual_discount", true)
  await updateCartPromotionsWorkflow(container as MedusaContainer).run({
    input: { cart_id: cartId, promo_codes: [code], action: action === "add" ? PromotionActions.ADD : PromotionActions.REMOVE, force_refresh_payment_collection: true },
  })
  return answer(container, owned)
}

export async function setPosCustomer(container: Container, userId: string, cartId: string, input: { email?: string; square_customer_id?: string }) {
  const db = squareSyncDb(container)
  const owned = await ownedCart(db, userId, cartId, "sell", true)
  if (input.email) {
    const customers = container.resolve(Modules.CUSTOMER)
    const [customer] = await customers.listCustomers({ email: input.email.trim().toLowerCase() }, { take: 1 })
    await updateCartWorkflow(container as MedusaContainer).run({
      input: { id: cartId, email: input.email.trim().toLowerCase(), ...(customer ? { customer_id: customer.id } : {}) },
    })
  }
  if (input.square_customer_id) {
    await db.query(`UPDATE square_pos_cart SET square_customer_id = $2, updated_at = now() WHERE cart_id = $1`, [cartId, input.square_customer_id])
    owned.squareCustomerId = input.square_customer_id
  }
  return answer(container, owned)
}

/** Makes the point-of-sale payment provider available on a region the merchant mapped to a Square location. */
export async function enablePosProviderOnRegion(container: Container, regionId: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "region", fields: ["id", "payment_providers.id"], filters: { id: regionId } })
  const region = (data as { id: string; payment_providers?: ({ id: string } | null)[] | null }[])[0]
  if (!region) throw new PosError("invalid_input", "That region does not exist.")
  const current = (region.payment_providers ?? []).flatMap((p) => (p ? [p.id] : []))
  if (current.includes(SQUARE_POS_PROVIDER_ID)) return
  await updateRegionsWorkflow(container as MedusaContainer).run({ input: { selector: { id: regionId }, update: { payment_providers: [...current, SQUARE_POS_PROVIDER_ID] } } })
}
