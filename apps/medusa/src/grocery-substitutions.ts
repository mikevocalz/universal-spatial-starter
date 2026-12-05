import type { MedusaRequest } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"

import { checkedContext, readRestaurantContext, restaurant, restaurantEnabled, variantPrices } from "./restaurant"
import { kitchenStockPreview } from "./restaurant-stock"
import { readMenuLine, toMinor } from "./modules/restaurant/menu"
import type { writableRestaurantCart } from "./api/store/carts/restaurant-cart-access"

type Line = { id: string; variant_id?: string | null; quantity: number; unit_price: number; metadata?: unknown }
type Cart = { currency_code: string; region_id?: string | null; items?: Line[] }
type Candidate = {
  id: string
  sku?: string | null
  product?: { status?: string; sales_channels?: ({ id: string } | null)[] | null } | null
  manage_inventory?: boolean
  allow_backorder?: boolean
  inventory_items?: ({ inventory_item_id: string; required_quantity?: number | null } | null)[] | null
}
export type GrocerySelectionInput = { line_id?: unknown; substitute_variant_id?: unknown; allow_substitution?: unknown }

const blocked = (message: string) => new MedusaError(MedusaError.Types.NOT_ALLOWED, message)
const invalid = (message: string) => new MedusaError(MedusaError.Types.INVALID_DATA, message)
const missing = (message = "Not found") => new MedusaError(MedusaError.Types.NOT_FOUND, message)
const hasId = (value: unknown, pattern: RegExp): value is string => typeof value === "string" && pattern.test(value)
const positiveInteger = (n: number) => Number.isSafeInteger(n) && n > 0

export function requireGrocerySubstitutions() {
  if (!restaurantEnabled() || (process.env.BUSINESS_INDUSTRY ?? "").trim().toLowerCase() !== "grocery") {
    throw missing()
  }
}

export function readGroceryLineId(value: unknown): string {
  if (!hasId(value, /^cali_[0-9A-Za-z]{10,40}$/)) throw invalid("A cart line is required.")
  return value
}

/** A read-only, non-binding price and availability check. Never writes inventory or payments. */
export async function quoteGrocerySubstitution(
  req: MedusaRequest,
  cart: Awaited<ReturnType<typeof writableRestaurantCart>>,
  body: GrocerySelectionInput,
) {
  const line_id = readGroceryLineId(body.line_id)
  const { substitute_variant_id, allow_substitution } = body
  if (!hasId(substitute_variant_id, /^variant_[0-9A-Za-z]{10,40}$/)) throw invalid("A substitute variant is required.")
  if (allow_substitution !== true) throw invalid("Select a substitute for this line to preview it.")
  const context = readRestaurantContext(cart.metadata)
  if (!context) throw blocked("Choose a grocery location before selecting a substitute.")
  const { location } = await checkedContext(req.scope, context)

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: carts } = await query.graph({
    entity: "cart",
    fields: ["currency_code", "region_id", "items.id", "items.variant_id", "items.quantity", "items.unit_price", "items.metadata"],
    filters: { id: cart.id },
  })
  const snapshot = carts[0] as Cart | undefined
  const line = snapshot?.items?.find((item) => item.id === line_id)
  if (!snapshot || !line) throw missing("Cart line not found")
  if (!line.variant_id || line.variant_id === substitute_variant_id || !positiveInteger(Number(line.quantity))) {
    throw invalid("Choose a different variant for a fixed-quantity line.")
  }
  const metadata = readMenuLine(line.metadata)
  if (!metadata || metadata.modifiers.length || metadata.note) {
    throw blocked("Substitutes are not available for items with custom choices or notes.")
  }

  const prices = await variantPrices(req.scope, [line.variant_id, substitute_variant_id], snapshot)
  const original = prices.get(line.variant_id)
  const substitute = prices.get(substitute_variant_id)
  if (!original || !substitute || original.product_id !== substitute.product_id || substitute.amount == null) {
    throw blocked("Choose another priced variant of this product.")
  }
  const rules = await restaurant(req.scope).menuRules([original.product_id])
  if (!rules.items.some((item) => item.product_id === original.product_id) || rules.groups.length) {
    throw blocked("This item does not support fixed-quantity substitutes.")
  }

  // A shopper can preview only an equal-or-cheaper replacement. Do not
  // accept a caller-supplied cap or use a new original catalog price.
  const currency = snapshot.currency_code
  const maxUnitMinor = toMinor(Number(line.unit_price), currency)
  const substituteUnitMinor = toMinor(substitute.amount, currency)
  if (maxUnitMinor !== metadata.base_minor || maxUnitMinor < 0 || substituteUnitMinor < 0 || substituteUnitMinor > maxUnitMinor) {
    throw blocked("The substitute costs more than the original line.")
  }

  const { data: candidates } = await query.graph({
    entity: "product_variant",
    fields: ["id", "sku", "product.status", "product.sales_channels.id", "manage_inventory", "allow_backorder", "inventory_items.inventory_item_id", "inventory_items.required_quantity"],
    filters: { id: substitute_variant_id },
  })
  const candidate = candidates[0] as Candidate | undefined
  const links = candidate?.inventory_items ?? []
  if (candidate?.id !== substitute_variant_id || !candidate.sku?.trim() || candidate.product?.status !== "published" ||
    !candidate.product.sales_channels?.some((channel) => channel?.id === cart.sales_channel_id) ||
    candidate.manage_inventory !== true || candidate.allow_backorder !== false || !links.length) {
    throw blocked("The substitute is not eligible at this location.")
  }

  const otherDemand = snapshot.items?.filter((item) => item.variant_id === substitute_variant_id)
    .reduce((sum, item) => sum + Number(item.quantity), 0) ?? 0
  const demand = Number(line.quantity) + otherDemand
  const inventoryDemand = new Map<string, number>()
  for (const link of links) {
    const needed = demand * Number(link?.required_quantity ?? 1)
    if (!link?.inventory_item_id || !positiveInteger(needed)) throw blocked("The substitute is not eligible at this location.")
    const units = (inventoryDemand.get(link.inventory_item_id) ?? 0) + needed
    if (!positiveInteger(units)) throw blocked("The substitute is not eligible at this location.")
    inventoryDemand.set(link.inventory_item_id, units)
  }

  if (!(await kitchenStockPreview(req.scope, cart.id, location.stock_location_id, inventoryDemand))) {
    throw blocked("The substitute is unavailable at this location.")
  }

  return {
    line_id,
    location_id: location.id,
    original_variant_id: line.variant_id,
    substitute_variant_id,
    quantity: Number(line.quantity),
    currency_code: currency,
    max_unit_minor: maxUnitMinor,
    substitute_unit_minor: substituteUnitMinor,
  }
}
