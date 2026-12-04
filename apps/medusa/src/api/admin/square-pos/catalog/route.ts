import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { ContainerRegistrationKeys, Modules, QueryContext } from "@medusajs/framework/utils"

import { toMinorUnits } from "../../../../modules/square-sync/engine"
import { PosError, staffAt } from "../../../../modules/square-sync/pos"
import { squareSyncDb } from "../../../../square-sync"
import { actorId, handle, ids, page, parse } from "../../../../api/admin/square-pos/http"

const query = page.extend({ square_location_id: ids.location, q: z.string().trim().max(100).optional(), category_id: ids.medusa.optional() })

type VariantRow = {
  id: string
  title: string | null
  sku: string | null
  barcode: string | null
  product_id: string
  product?: { id: string; title: string; thumbnail: string | null; categories?: ({ id: string } | null)[] | null } | null
  calculated_price?: { calculated_amount: number | string | null; currency_code: string | null } | null
  inventory_items?: ({ inventory_item_id: string } | null)[] | null
  manage_inventory?: boolean | null
}

/**
 * GET /admin/square-pos/catalog?square_location_id=&q=&category_id=&limit=&offset=
 * Medusa's catalog for the location's region and sales channel, priced by
 * Medusa, with stock at the mapped stock location and the Square variation
 * each variant is mapped to.
 */
export const GET = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => {
    const input = parse(query, req.query)
    const db = squareSyncDb(req.scope)
    const staff = await staffAt(db, actorId(req), input.square_location_id, ["sell", "view_reports"])
    if (!staff.regionId || !staff.salesChannelId) throw new PosError("unsupported", "Set this location's region and sales channel in the Square settings first.")
    const region = await req.scope.resolve(Modules.REGION).retrieveRegion(staff.regionId)
    const currency = region.currency_code.toUpperCase()
    const graph = req.scope.resolve(ContainerRegistrationKeys.QUERY)
    const filters: Record<string, unknown> = { product: { sales_channels: { id: staff.salesChannelId }, status: "published" } }
    if (input.q) filters.$or = [{ title: { $ilike: `%${input.q}%` } }, { sku: { $ilike: `%${input.q}%` } }, { barcode: input.q }, { product: { title: { $ilike: `%${input.q}%` } } }]
    if (input.category_id) filters.product = { ...(filters.product as object), categories: { id: input.category_id } }
    const { data, metadata } = await graph.graph({
      entity: "product_variant",
      fields: ["id", "title", "sku", "barcode", "product_id", "manage_inventory", "product.id", "product.title", "product.thumbnail", "product.categories.id", "inventory_items.inventory_item_id", "calculated_price.*"],
      filters,
      pagination: { skip: input.offset, take: input.limit, order: { id: "ASC" } },
      context: { calculated_price: QueryContext({ region_id: staff.regionId, currency_code: region.currency_code }) },
    })
    const rows = data as VariantRow[]
    const itemIds = rows.flatMap((r) => (r.inventory_items ?? []).flatMap((i) => (i ? [i.inventory_item_id] : [])))
    const levels = itemIds.length ? await req.scope.resolve(Modules.INVENTORY).listInventoryLevels({ inventory_item_id: itemIds, location_id: staff.stockLocationId }) : []
    const mapped = rows.length
      ? await db.query<{ variant_id: string; square_variation_id: string }>(
          `SELECT variant_id, square_variation_id FROM square_variation_map WHERE binding_id = $1 AND variant_id = ANY($2::text[]) AND deleted_at IS NULL`,
          [staff.bindingId, rows.map((r) => r.id)]
        )
      : []
    return {
      square_location_id: input.square_location_id,
      stock_location_id: staff.stockLocationId,
      region_id: staff.regionId,
      currency,
      variants: rows.map((r) => {
        const item = r.inventory_items?.[0]?.inventory_item_id
        const level = item ? levels.find((l) => l.inventory_item_id === item) : undefined
        const amount = r.calculated_price?.calculated_amount
        return {
          variant_id: r.id,
          product_id: r.product_id,
          product_title: r.product?.title ?? "",
          variant_title: r.title,
          sku: r.sku,
          barcode: r.barcode,
          thumbnail: r.product?.thumbnail ?? null,
          category_ids: (r.product?.categories ?? []).flatMap((c) => (c ? [c.id] : [])),
          price: amount == null ? null : { amount: toMinorUnits(Number(amount), currency), currency },
          available_quantity: r.manage_inventory === false || !level ? null : Number(level.stocked_quantity) - Number(level.reserved_quantity),
          square_variation_id: mapped.find((m) => m.variant_id === r.id)?.square_variation_id ?? null,
        }
      }),
      count: metadata?.count ?? rows.length,
      limit: input.limit,
      offset: input.offset,
    }
  })
