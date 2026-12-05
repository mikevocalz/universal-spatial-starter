// Shared restaurant helpers: resolving the module, the ticket lock, the cart's
// restaurant context, and the menu-line and stock checks the cart hooks and
// workflows run (src/workflows/hooks/restaurant-guard.ts,
// src/workflows/restaurant/*).
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules, QueryContext } from "@medusajs/framework/utils"

import { RESTAURANT_MODULE } from "./modules/restaurant"
import { restaurantEnabled } from "./modules/restaurant/feature"
import {
  cleanNote,
  isFulfillmentMode,
  menuUnitPrice,
  readMenuLine,
  toMinor,
  validateSelection,
  type ChosenModifier,
  type FulfillmentMode,
  type MenuLineMetadata,
} from "./modules/restaurant/menu"
import type { Location, MenuRules } from "./modules/restaurant/service"
import type RestaurantModuleService from "./modules/restaurant/service"

import { assertPickupSchedule, pickupInstant } from "./modules/restaurant/prep-window"

export { restaurantEnabled }

export function restaurant(container: MedusaContainer): RestaurantModuleService {
  return container.resolve<RestaurantModuleService>(RESTAURANT_MODULE)
}

/** The lock every change to one kitchen ticket takes (Locking Module, Postgres provider). */
export function withTicketLock<T>(container: MedusaContainer, ticketId: string, job: () => Promise<T>): Promise<T> {
  return container.resolve(Modules.LOCKING).execute(`kitchen-ticket:${ticketId}`, job, { timeout: 10 })
}

export const notFound = (what = "Not found") => new MedusaError(MedusaError.Types.NOT_FOUND, what)

/** Where and how a bag's order is to be made and handed over (`cart.metadata.restaurant`, copied to the order). */
export type RestaurantContext = { location_id: string; fulfillment_mode: FulfillmentMode; handoff_detail?: string; scheduled_for?: string }

export function readRestaurantContext(metadata: unknown): RestaurantContext | undefined {
  const value = (metadata as { restaurant?: Partial<RestaurantContext> } | null | undefined)?.restaurant
  if (!value || typeof value.location_id !== "string" || !isFulfillmentMode(value.fulfillment_mode)) return undefined
  const scheduled = pickupInstant(value.scheduled_for)
  if (value.scheduled_for != null && !scheduled) return undefined
  return {
    location_id: value.location_id,
    ...(scheduled ? { scheduled_for: scheduled } : {}),
    fulfillment_mode: value.fulfillment_mode,
    ...(typeof value.handoff_detail === "string" ? { handoff_detail: value.handoff_detail } : {}),
  }
}

/** Validates a requested context against the kitchen: it exists, takes orders and offers the mode. */
export async function checkedContext(container: MedusaContainer, input: { location_id?: unknown; fulfillment_mode?: unknown; handoff_detail?: unknown; scheduled_for?: unknown }): Promise<{ context: RestaurantContext; location: Location }> {
  if (typeof input.location_id !== "string" || !input.location_id) throw new MedusaError(MedusaError.Types.INVALID_DATA, "location_id is required.")
  if (!isFulfillmentMode(input.fulfillment_mode)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "fulfillment_mode must be dine_in, takeout, pickup, curbside or delivery.")
  }
  const [location] = (await restaurant(container).listRestaurantLocations({ id: input.location_id })) as unknown as Location[]
  if (!location) throw new MedusaError(MedusaError.Types.INVALID_DATA, "That location does not exist.")
  if (!location.accepting_orders) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, `${location.name} is not taking orders right now.`)
  if (!location.fulfillment_modes.includes(input.fulfillment_mode)) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, `${location.name} does not offer ${input.fulfillment_mode.replace("_", "-")}.`)
  }
  const detail = cleanNote(input.handoff_detail)
  if ((input.fulfillment_mode === "dine_in" || input.fulfillment_mode === "curbside") && !detail) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      input.fulfillment_mode === "dine_in" ? "Add your table number." : "Describe your car so staff can find you.",
    )
  }
  const scheduled = assertPickupSchedule(input.scheduled_for, input.fulfillment_mode, location.default_prep_minutes)
  return { context: { location_id: location.id, fulfillment_mode: input.fulfillment_mode, ...(detail ? { handoff_detail: detail } : {}), ...(scheduled ? { scheduled_for: scheduled } : {}) }, location }
}

type VariantPrice = { id: string; product_id: string; title: string; amount: number | null }

/** The variants' product ids and their current calculated prices in the cart's region and currency (Medusa Pricing). */
export async function variantPrices(
  container: MedusaContainer,
  variantIds: string[],
  pricing: { region_id?: string | null; currency_code: string },
): Promise<Map<string, VariantPrice>> {
  const ids = [...new Set(variantIds.filter(Boolean))]
  if (!ids.length) return new Map()
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "product_variant",
    fields: ["id", "title", "product_id", "product.title", "calculated_price.calculated_amount"],
    filters: { id: ids },
    context: {
      calculated_price: QueryContext({ currency_code: pricing.currency_code, ...(pricing.region_id ? { region_id: pricing.region_id } : {}) }),
    },
  })
  type Row = { id: string; title?: string | null; product_id: string; product?: { title?: string | null } | null; calculated_price?: { calculated_amount?: number | string | null } | null }
  return new Map(
    (data as Row[]).map((v) => {
      const amount = v.calculated_price?.calculated_amount
      return [v.id, { id: v.id, product_id: v.product_id, title: v.product?.title ?? v.title ?? "This item", amount: amount == null ? null : Number(amount) }]
    }),
  )
}

/** The menu line a shopper's choices make: validated modifiers, exact unit price and the metadata the line carries. */
export function buildMenuLine(
  rules: MenuRules,
  variant: VariantPrice,
  currencyCode: string,
  modifierIds: readonly unknown[],
  note?: string,
): { unit_price: number; metadata: { restaurant: MenuLineMetadata }; chosen: ChosenModifier[] } {
  if (variant.amount == null) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, `${variant.title} has no price in ${currencyCode.toUpperCase()}.`)
  const groups = rules.groups.filter((g) => g.product_id === variant.product_id)
  const chosen = validateSelection(groups, rules.modifiers, modifierIds, currencyCode)
  const { unit_price, base_minor } = menuUnitPrice(variant.amount, chosen, currencyCode)
  return { unit_price, chosen, metadata: { restaurant: { v: 1, modifiers: chosen, base_minor, ...(note ? { note } : {}) } } }
}

// Compared field by field: Postgres jsonb does not keep key order.
const modifierKey = (m: Partial<ChosenModifier> | null | undefined) => JSON.stringify([m?.id, m?.group_id, m?.group, m?.name, m?.price_minor])
const sameModifiers = (a: ChosenModifier[], b: ChosenModifier[]) => a.length === b.length && a.every((m, i) => modifierKey(m) === modifierKey(b[i]))

type LineInput = { variant_id?: string | null; unit_price?: unknown; metadata?: unknown; title?: string | null }

/**
 * Checks every line of a menu item: it carries its choices, the choices are
 * still valid and available, and its unit price is exactly the variant's
 * current price plus the choices. Lines of products that are not menu items
 * pass untouched. Throws NOT_ALLOWED naming the item.
 */
export async function assertMenuLines(
  container: MedusaContainer,
  cart: { region_id?: string | null; currency_code?: string | null },
  lines: LineInput[] | undefined,
): Promise<void> {
  if (!restaurantEnabled() || !lines?.length || !cart.currency_code) return
  const currency = cart.currency_code
  const prices = await variantPrices(container, lines.map((l) => l.variant_id ?? ""), { region_id: cart.region_id, currency_code: currency })
  const rules = await restaurant(container).menuRules([...prices.values()].map((v) => v.product_id))
  const menuProducts = new Set(rules.items.map((i) => i.product_id))
  for (const line of lines) {
    const variant = line.variant_id ? prices.get(line.variant_id) : undefined
    if (!variant || !menuProducts.has(variant.product_id)) continue
    const meta = readMenuLine(line.metadata)
    if (!meta) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, `Add ${variant.title} from the menu with its choices.`)
    const expected = buildMenuLine(rules, variant, currency, meta.modifiers.map((m) => m?.id), cleanNote(meta.note))
    const same =
      line.unit_price != null &&
      toMinor(Number(line.unit_price), currency) === toMinor(expected.unit_price, currency) &&
      sameModifiers(expected.metadata.restaurant.modifiers, meta.modifiers) &&
      expected.metadata.restaurant.base_minor === meta.base_minor
    if (!same) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, `The menu changed for ${variant.title}. Remove it and add it again to see the current price.`)
    }
  }
}

/** What a bag takes from a kitchen's stock: inventory units per inventory item, with a product title to name it by. */
export type StockNeed = { inventory_item_id: string; quantity: number; title: string }

/**
 * The inventory units these lines take, summed per inventory item. Variants
 * that do not track stock, or that allow backorders, take none.
 */
export async function stockNeeds(container: MedusaContainer, lines: { variant_id?: string | null; quantity: unknown }[]): Promise<StockNeed[]> {
  const wanted = new Map<string, number>()
  for (const line of lines) if (line.variant_id) wanted.set(line.variant_id, (wanted.get(line.variant_id) ?? 0) + Number(line.quantity))
  if (!wanted.size) return []
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "product_variant",
    fields: ["id", "title", "product.title", "manage_inventory", "allow_backorder", "inventory_items.inventory_item_id", "inventory_items.required_quantity"],
    filters: { id: [...wanted.keys()] },
  })
  type Row = {
    id: string
    title?: string | null
    product?: { title?: string | null } | null
    manage_inventory?: boolean
    allow_backorder?: boolean
    inventory_items?: { inventory_item_id: string; required_quantity?: number | null }[] | null
  }
  const needs = new Map<string, StockNeed>()
  for (const variant of data as Row[]) {
    if (!variant.manage_inventory || variant.allow_backorder) continue
    for (const link of variant.inventory_items ?? []) {
      const quantity = (wanted.get(variant.id) ?? 0) * Number(link.required_quantity ?? 1)
      const need = needs.get(link.inventory_item_id)
      if (need) need.quantity += quantity
      else needs.set(link.inventory_item_id, { inventory_item_id: link.inventory_item_id, quantity, title: variant.product?.title ?? variant.title ?? "An item" })
    }
  }
  return [...needs.values()]
}

/** Stocked minus reserved at one stock location (Medusa Inventory); an item with no level there has none. */
export async function availableAt(container: MedusaContainer, stockLocationId: string, inventoryItemId: string): Promise<number> {
  return Number(await container.resolve(Modules.INVENTORY).retrieveAvailableQuantity(inventoryItemId, [stockLocationId]).catch(() => 0))
}

export const soldOut = (title: string) => new MedusaError(MedusaError.Types.NOT_ALLOWED, `${title} is sold out at this location.`)

/**
 * Refuses a bag the chosen kitchen cannot make: each tracked inventory item
 * must be available at the kitchen's stock location. A read, for the menu and
 * for merging bags; checkout claims the stock under a lock instead
 * (holdKitchenStock, src/restaurant-stock.ts).
 */
export async function assertStockAt(container: MedusaContainer, stockLocationId: string, lines: { variant_id?: string | null; quantity: unknown }[]): Promise<void> {
  for (const need of await stockNeeds(container, lines)) {
    if ((await availableAt(container, stockLocationId, need.inventory_item_id)) < need.quantity) throw soldOut(need.title)
  }
}

/** The ids of tracked variants with nothing left at a stock location, for the menu's "sold out" badges. */
export async function soldOutVariants(container: MedusaContainer, stockLocationId: string, variantIds: string[]): Promise<string[]> {
  const out: string[] = []
  for (const id of variantIds) {
    try {
      await assertStockAt(container, stockLocationId, [{ variant_id: id, quantity: 1 }])
    } catch (error) {
      if (error instanceof MedusaError && error.type === MedusaError.Types.NOT_ALLOWED) out.push(id)
      else throw error
    }
  }
  return out
}

/** Staff may be limited to some kitchens by `user.metadata.kitchen_location_ids`; without it they see every kitchen. */
export async function staffLocations(container: MedusaContainer, userId: string | undefined): Promise<string[] | null> {
  if (!userId) throw notFound()
  const user = await container.resolve(Modules.USER).retrieveUser(userId).catch(() => null)
  const ids = (user?.metadata as { kitchen_location_ids?: unknown } | null | undefined)?.kitchen_location_ids
  return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string") : null
}

export async function assertStaffLocation(container: MedusaContainer, userId: string | undefined, locationId: string): Promise<void> {
  const allowed = await staffLocations(container, userId)
  if (allowed && !allowed.includes(locationId)) throw notFound("Location not found")
}
