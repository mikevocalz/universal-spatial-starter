// One bag per customer across web and native (docs/AUTH-CONTRACT.md,
// "Guest cart merge").
//
// The customer's bag is their newest Medusa cart that has not completed. On
// sign-in the client hands over the guest cart it held:
// - no customer cart yet: the guest cart becomes theirs through
//   transferCartCustomerWorkflow, the workflow behind Medusa's own
//   POST /store/carts/:id/customer (@medusajs/medusa
//   dist/api/store/carts/[id]/customer/route.js);
// - a customer cart already exists (signed in on the other device): the guest
//   lines are added to it with addToCartWorkflow, quantities adding up the way
//   docs/AUTH-CONTRACT.md describes ("Guest cart merge"), and
//   then removed from the guest cart with deleteLineItemsWorkflow, so a retry
//   of the same merge adds nothing twice.
// Any caller who knows a guest cart's id can claim it, exactly as with
// Medusa's own POST /store/carts/:id/customer: Medusa treats a cart id as the
// guest's credential. A cart that belongs to another account is never moved.
// Standard carts move variant IDs and quantities. Restaurant carts also
// revalidate their kitchen and rebuild authoritative prices and modifier data.
import { randomUUID } from "node:crypto"
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { addToCartWorkflow, deleteLineItemsWorkflow, transferCartCustomerWorkflow } from "@medusajs/medusa/core-flows"

import { cleanNote, readMenuLine, toMinor } from "../modules/restaurant/menu"
import { assertMenuLines, assertStockAt, checkedContext, readRestaurantContext, restaurant, restaurantEnabled, variantPrices, buildMenuLine } from "../restaurant"
import { mergeRestaurantCartWorkflow, restaurantCartMergeTransactionId } from "../workflows/restaurant/merge-restaurant-cart"

type CartLine = { id: string; variant_id: string | null; quantity: unknown; unit_price: unknown; metadata?: unknown }
type MergeCart = { id: string; customer_id?: string | null; completed_at?: unknown; currency_code?: string | null; region_id?: string | null; metadata?: unknown; items?: (CartLine | null)[] | null }
const linesOf = (cart: MergeCart) => (cart.items ?? []).filter((item): item is CartLine & { variant_id: string } => Boolean(item?.variant_id))

const CART_FIELDS = ["id", "region_id", "currency_code", "customer_id", "email", "completed_at", "total", "subtotal", "items.id", "items.variant_id", "items.quantity", "items.title", "items.unit_price"]

const notFound = () => new MedusaError(MedusaError.Types.NOT_FOUND, "Cart not found")

export async function readCart(scope: MedusaContainer, id: string) {
  return queryCart(scope, id, CART_FIELDS)
}

async function queryCart(scope: MedusaContainer, id: string, fields: string[]) {
  const query = scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "cart", fields, filters: { id } })
  return data[0] ?? null
}

async function readMergeCart(scope: MedusaContainer, id: string): Promise<MergeCart | null> {
  return await queryCart(scope, id, [...CART_FIELDS, "items.metadata", "metadata"]) as MergeCart | null
}

// Identity readback only adds the restaurant fields needed by the signed-in
// shopper's bag. Other cart metadata remains private, including on room-lines.
async function readIdentityCart(scope: MedusaContainer, id: string) {
  const cart = await readMergeCart(scope, id)
  if (!cart) return null
  const { metadata, items, ...base } = cart
  const context = readRestaurantContext(metadata)
  return {
    ...base,
    ...(context ? { metadata: { restaurant: context } } : {}),
    items: (items ?? []).map((item) => {
      if (!item) return item
      const { metadata, ...line } = item
      const menu = readMenuLine(metadata)
      return menu ? { ...line, metadata: { restaurant: menu } } : line
    }),
  }
}

/** The customer's open cart: the newest one not yet completed. */
export async function findCustomerCart(scope: MedusaContainer, customerId: string, exceptId?: string): Promise<string | null> {
  const carts = await scope
    .resolve(Modules.CART)
    .listCarts({ customer_id: customerId }, { select: ["id", "completed_at", "updated_at"], order: { updated_at: "DESC" }, take: 20 })
  return carts.find((cart) => cart.id !== exceptId && !cart.completed_at)?.id ?? null
}

/**
 * Serialized per customer, so two devices signing in together cannot both
 * read the same guest lines and add them twice.
 */
export async function mergeGuestCart(scope: MedusaContainer, customerId: string, guestCartId: string | undefined) {
  if (guestCartId === undefined) return mergeLocked(scope, customerId, undefined)
  const lock = scope.resolve(Modules.LOCKING)
  return lock.execute([`identity-cart:${customerId}`, `identity-guest-cart:${guestCartId}`],
    () => mergeLocked(scope, customerId, guestCartId), { timeout: 10 })
}

const pendingRestaurantMerge = () => new MedusaError(MedusaError.Types.NOT_ALLOWED,
  "A previous bag move hasn't finished. Nothing else was added; please try again later.")

async function assertNoPendingRestaurantMerge(scope: MedusaContainer, sourceId: string) {
  const engine = scope.resolve(Modules.WORKFLOW_ENGINE)
  const executions = await engine.listWorkflowExecutions({
    workflow_id: mergeRestaurantCartWorkflow.getName(),
    transaction_id: restaurantCartMergeTransactionId(sourceId),
  }, { take: 1 })
  if (executions.length) throw pendingRestaurantMerge()
}

async function mergeLocked(scope: MedusaContainer, customerId: string, guestCartId: string | undefined) {
  if (guestCartId === undefined) {
    const id = await findCustomerCart(scope, customerId)
    return id ? readIdentityCart(scope, id) : null
  }

  const guest = await readMergeCart(scope, guestCartId)
  if (!guest || guest.completed_at) throw notFound()
  if (guest.customer_id && guest.customer_id !== customerId) {
    // A cart that names a customer may move only when that customer is a
    // guest record (Medusa makes one when a guest enters an email). Another
    // account's cart answers as if it did not exist.
    const owner = await scope.resolve(Modules.CUSTOMER).retrieveCustomer(guest.customer_id)
    if (owner.has_account) throw notFound()
  }

  if (restaurantEnabled() || readRestaurantContext(guest.metadata) || linesOf(guest).some((line) => readMenuLine(line.metadata))) {
    await assertNoPendingRestaurantMerge(scope, guest.id)
  }
  const existing = await findCustomerCart(scope, customerId, guest.id)
  if (!existing) {
    await transferCartCustomerWorkflow(scope).run({ input: { id: guest.id, customer_id: customerId } })
    return readIdentityCart(scope, guest.id)
  }

  const lines = linesOf(guest)
  if (lines.length > 0) {
    const target = await readMergeCart(scope, existing)
    if (!target || target.completed_at || target.customer_id !== customerId) throw notFound()
    const fromContext = readRestaurantContext(guest.metadata)
    const toContext = readRestaurantContext(target.metadata)
    if (fromContext || toContext || [...lines, ...linesOf(target)].some((item) => readMenuLine(item.metadata))) {
      await mergeRestaurantCarts(scope, guest, target)
      return readIdentityCart(scope, existing)
    }
    await addToCartWorkflow(scope).run({
      input: { cart_id: existing, items: lines.map((item) => ({ variant_id: item.variant_id, quantity: Number(item.quantity) })) },
    })
    await deleteLineItemsWorkflow(scope).run({ input: { cart_id: guest.id, ids: lines.map((item) => item.id) } })
  }
  return readIdentityCart(scope, existing)
}

/** A saved food choice is meaningful only for its original kitchen and handoff. */
async function mergeRestaurantCarts(scope: MedusaContainer, source: MergeCart, target: MergeCart) {
  // Nested Medusa add/delete flows skip their own cart locks. Acquire both
  // standard cart locks before reading quantities or changing either bag.
  const lock = scope.resolve(Modules.LOCKING)
  const keys = [source.id, target.id].sort()
  const ownerId = `restaurant-cart-merge:${randomUUID()}`
  try {
    try {
      await lock.acquire(keys, { ownerId, expire: 120 })
    } catch {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "One of these bags is being updated. Please retry; your guest bag was kept.")
    }
    const [liveSource, liveTarget] = await Promise.all([readMergeCart(scope, source.id), readMergeCart(scope, target.id)])
    if (!liveSource || !liveTarget || liveSource.completed_at || liveTarget.completed_at ||
      liveSource.customer_id !== source.customer_id || liveTarget.customer_id !== target.customer_id) throw notFound()
    if (linesOf(liveSource).length) await mergeLockedRestaurantCarts(scope, liveSource, liveTarget)
  } finally {
    // Providers can acquire more than one lock in sequence. The unique owner
    // allows releasing a partially acquired set without touching other owners.
    await lock.release(keys, { ownerId })
  }
}

async function mergeLockedRestaurantCarts(scope: MedusaContainer, source: MergeCart, target: MergeCart) {
  const sourceContext = readRestaurantContext(source.metadata)
  const targetContext = readRestaurantContext(target.metadata)
  const refused = () => new MedusaError(MedusaError.Types.NOT_ALLOWED,
    "These bags use different restaurant locations, handoff details, or checkout settings. Your guest bag was kept.")
  if (!restaurantEnabled() || !sourceContext || !targetContext || !source.currency_code ||
    sourceContext.location_id !== targetContext.location_id ||
    sourceContext.fulfillment_mode !== targetContext.fulfillment_mode ||
    sourceContext.scheduled_for !== targetContext.scheduled_for ||
    cleanNote(sourceContext.handoff_detail) !== cleanNote(targetContext.handoff_detail) ||
    source.region_id !== target.region_id || source.currency_code !== target.currency_code) throw refused()

  const sourceLines = linesOf(source)
  const targetLines = linesOf(target)
  if (sourceLines.length !== (source.items ?? []).length || targetLines.length !== (target.items ?? []).length) throw refused()
  const allLines = [...sourceLines, ...targetLines]
  const { location } = await checkedContext(scope, targetContext)
  await assertMenuLines(scope, target, allLines)
  await assertStockAt(scope, location.stock_location_id, allLines)
  const variants = await variantPrices(scope, sourceLines.map((item) => item.variant_id), { region_id: target.region_id, currency_code: source.currency_code })
  const rules = await restaurant(scope).menuRules([...variants.values()].map((variant) => variant.product_id))
  const menuProducts = new Set(rules.items.map((item) => item.product_id))
  const currency = source.currency_code
  const items = sourceLines.map((item) => {
    const variant = variants.get(item.variant_id)
    const quantity = Number(item.quantity)
    if (!variant || !Number.isSafeInteger(quantity) || quantity < 1) throw refused()
    const base = { variant_id: item.variant_id, quantity }
    if (!menuProducts.has(variant.product_id)) {
      if (item.metadata && Object.keys(item.metadata).length) throw refused()
      return base
    }
    const menu = readMenuLine(item.metadata)
    if (!menu) throw refused()
    const line = buildMenuLine(rules, variant, currency, menu.modifiers.map((modifier) => modifier.id), cleanNote(menu.note))
    if (item.unit_price == null || toMinor(Number(item.unit_price), currency) !== toMinor(line.unit_price, currency)) throw refused()
    return { ...base, unit_price: line.unit_price, metadata: line.metadata }
  })
  const ids = sourceLines.map((item) => item.id)
  const result = await mergeRestaurantCartWorkflow(scope).run({
    context: { transactionId: restaurantCartMergeTransactionId(source.id) },
    input: { destination: { cart_id: target.id, items }, source: { cart_id: source.id, ids } },
  })
  if (!result.transaction.hasFinished()) throw pendingRestaurantMerge()
}
