// One bag per customer across web and native (prompt 3 M2;
// docs/evidence/M2/DECISIONS.md 2 and 3).
//
// The customer's bag is their newest Medusa cart that has not completed. On
// sign-in the client hands over the guest cart it held:
// - no customer cart yet: the guest cart becomes theirs through
//   transferCartCustomerWorkflow, the workflow behind Medusa's own
//   POST /store/carts/:id/customer (@medusajs/medusa
//   dist/api/store/carts/[id]/customer/route.js);
// - a customer cart already exists (signed in on the other device): the guest
//   lines are added to it with addToCartWorkflow, quantities adding up the way
//   W4's bag merge did (docs/evidence/W4/CONTRACT.md, "Guest bag merge"), and
//   then removed from the guest cart with deleteLineItemsWorkflow, so a retry
//   of the same merge adds nothing twice.
// Any caller who knows a guest cart's id can claim it, exactly as with
// Medusa's own POST /store/carts/:id/customer: Medusa treats a cart id as the
// guest's credential. A cart that belongs to another account is never moved.
// Prices come from Medusa in both cases (prompt 3 law 3): only variant ids
// and quantities move.
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { addToCartWorkflow, deleteLineItemsWorkflow, transferCartCustomerWorkflow } from "@medusajs/medusa/core-flows"

const CART_FIELDS = ["id", "region_id", "currency_code", "customer_id", "email", "completed_at", "total", "subtotal", "items.id", "items.variant_id", "items.quantity", "items.title", "items.unit_price"]

const notFound = () => new MedusaError(MedusaError.Types.NOT_FOUND, "Cart not found")

export async function readCart(scope: MedusaContainer, id: string) {
  const query = scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "cart", fields: CART_FIELDS, filters: { id } })
  return data[0] ?? null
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
  return scope.resolve(Modules.LOCKING).execute(`identity-cart:${customerId}`, () => mergeLocked(scope, customerId, guestCartId), { timeout: 10 })
}

async function mergeLocked(scope: MedusaContainer, customerId: string, guestCartId: string | undefined) {
  if (guestCartId === undefined) {
    const id = await findCustomerCart(scope, customerId)
    return id ? readCart(scope, id) : null
  }

  const guest = await readCart(scope, guestCartId)
  if (!guest || guest.completed_at) throw notFound()
  if (guest.customer_id && guest.customer_id !== customerId) {
    // A cart that names a customer may move only when that customer is a
    // guest record (Medusa makes one when a guest enters an email). Another
    // account's cart answers as if it did not exist.
    const owner = await scope.resolve(Modules.CUSTOMER).retrieveCustomer(guest.customer_id)
    if (owner.has_account) throw notFound()
  }

  const existing = await findCustomerCart(scope, customerId, guest.id)
  if (!existing) {
    await transferCartCustomerWorkflow(scope).run({ input: { id: guest.id, customer_id: customerId } })
    return readCart(scope, guest.id)
  }

  type Line = { id: string; variant_id: string | null; quantity: unknown }
  const lines = ((guest.items ?? []) as (Line | null)[]).filter((item): item is Line & { variant_id: string } => Boolean(item?.variant_id))
  if (lines.length > 0) {
    await addToCartWorkflow(scope).run({
      input: { cart_id: existing, items: lines.map((item) => ({ variant_id: item.variant_id, quantity: Number(item.quantity) })) },
    })
    await deleteLineItemsWorkflow(scope).run({ input: { cart_id: guest.id, ids: lines.map((item) => item.id) } })
  }
  return readCart(scope, existing)
}
