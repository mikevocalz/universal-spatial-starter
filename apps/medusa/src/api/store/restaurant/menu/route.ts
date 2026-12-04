import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"

import { restaurant, soldOutVariants } from "../../../../restaurant"
import { modifierPrice } from "../../../../modules/restaurant/menu"
import type { Location } from "../../../../modules/restaurant/service"

// GET /store/restaurant/menu?location_id=&currency_code=: the menu items sold
// on this publishable key's sales channels, with their modifier groups,
// choice prices (minor units) and what is sold out at the location. Product
// titles, images and variant prices come from Medusa's /store/products.
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { location_id, currency_code } = req.query as { location_id?: unknown; currency_code?: unknown }
  if (typeof location_id !== "string" || !location_id) throw new MedusaError(MedusaError.Types.INVALID_DATA, "location_id is required.")
  const currency = typeof currency_code === "string" && /^[a-z]{3}$/i.test(currency_code) ? currency_code.toLowerCase() : "usd"
  const service = restaurant(req.scope)
  const [location] = (await service.listRestaurantLocations({ id: location_id })) as unknown as Location[]
  if (!location) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Location not found")

  const channels = (req as MedusaRequest & { publishable_key_context?: { sales_channel_ids?: string[] } }).publishable_key_context?.sales_channel_ids ?? []
  const items = (await service.listMenuItems({})) as unknown as { product_id: string; prep_minutes: number | null }[]
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = items.length
    ? await query.graph({
        entity: "product",
        fields: ["id", "status", "variants.id", "sales_channels.id"],
        filters: { id: items.map((i) => i.product_id) },
      })
    : { data: [] }
  type Row = { id: string; status: string; variants?: ({ id: string } | null)[] | null; sales_channels?: ({ id: string } | null)[] | null }
  const visible = (data as Row[]).filter((p) => p.status === "published" && (p.sales_channels ?? []).some((c) => c && channels.includes(c.id)))
  const rules = await service.menuRules(visible.map((p) => p.id))
  const variantIds = visible.flatMap((p) => (p.variants ?? []).flatMap((v) => (v ? [v.id] : [])))
  const soldOut = new Set(await soldOutVariants(req.scope, location.stock_location_id, variantIds))
  const order = (a: { sort_order?: number; name: string }, b: { sort_order?: number; name: string }) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.name.localeCompare(b.name)

  res.set("Cache-Control", "no-store")
  res.json({
    location: { id: location.id, name: location.name, accepting_orders: location.accepting_orders, fulfillment_modes: location.fulfillment_modes },
    currency_code: currency,
    items: visible.map((product) => {
      const item = items.find((i) => i.product_id === product.id)!
      return {
        product_id: product.id,
        prep_minutes: item.prep_minutes ?? location.default_prep_minutes,
        sold_out_variant_ids: (product.variants ?? []).flatMap((v) => (v && soldOut.has(v.id) ? [v.id] : [])),
        modifier_groups: rules.groups
          .filter((g) => g.product_id === product.id)
          .sort(order)
          .map((g) => ({
            id: g.id,
            name: g.name,
            min_select: g.min_select,
            max_select: g.max_select,
            required: g.min_select > 0,
            modifiers: rules.modifiers
              .filter((m) => m.group_id === g.id)
              .sort(order)
              .map((m) => ({ id: m.id, name: m.name, price_minor: modifierPrice(m, currency), available: m.is_available })),
          })),
      }
    }),
  })
}
