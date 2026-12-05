import { MedusaError } from "@medusajs/framework/utils"
import { createStep, createWorkflow, StepResponse, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { addToCartWorkflow, useQueryGraphStep } from "@medusajs/medusa/core-flows"

import { buildMenuLine, restaurant, variantPrices } from "../../restaurant"
import { cleanNote } from "../../modules/restaurant/menu"

export type AddMenuItemInput = { cart_id: string; variant_id: string; quantity: number; modifiers: unknown[]; note?: unknown }

type PrepareInput = AddMenuItemInput & { cart: { id: string; currency_code: string; region_id?: string | null; completed_at?: string | null } }

/** Validates the choices and prices the line: the variant's Medusa price plus the chosen modifiers, in exact minor units. */
export const prepareMenuLineStep = createStep("prepare-menu-line", async (input: PrepareInput, { container }) => {
  if (input.cart.completed_at) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This bag has already been ordered.")
  if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > 99) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "quantity must be a whole number from 1 to 99.")
  }
  const prices = await variantPrices(container, [input.variant_id], { region_id: input.cart.region_id, currency_code: input.cart.currency_code })
  const variant = prices.get(input.variant_id)
  if (!variant) throw new MedusaError(MedusaError.Types.INVALID_DATA, "That menu item does not exist.")
  const rules = await restaurant(container).menuRules([variant.product_id])
  if (!rules.items.length) throw new MedusaError(MedusaError.Types.INVALID_DATA, "That product is not on the menu.")
  const line = buildMenuLine(rules, variant, input.cart.currency_code, input.modifiers, cleanNote(input.note))
  return new StepResponse({ variant_id: input.variant_id, quantity: input.quantity, unit_price: line.unit_price, metadata: line.metadata })
})

// POST /store/carts/:id/menu-items. Adds through Medusa's own add-to-cart
// workflow (custom unit price), so the cart, its totals, taxes, promotions
// and stock checks stay Medusa's. The add-to-cart validate hook checks the
// price again (src/workflows/hooks/sales-channel-guard.ts).
export const addMenuItemToCartWorkflow = createWorkflow("add-menu-item-to-cart", (input: AddMenuItemInput) => {
  const { data: carts } = useQueryGraphStep({
    entity: "cart",
    fields: ["id", "currency_code", "region_id", "completed_at"],
    filters: { id: input.cart_id },
    options: { throwIfKeyNotFound: true },
  })
  const prepareInput = transform({ input, carts }, ({ input, carts }) => ({ ...input, cart: carts[0] as PrepareInput["cart"] }))
  const item = prepareMenuLineStep(prepareInput)
  const addInput = transform({ input, item }, ({ input, item }) => ({ cart_id: input.cart_id, items: [item] }))
  addToCartWorkflow.runAsStep({ input: addInput })
  return new WorkflowResponse(item)
})
