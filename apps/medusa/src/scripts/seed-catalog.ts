// The asset pack's 50 products in Medusa (Prompt 3, M1): one "Material"
// option per product whose values are its `materialOptions`, one variant per
// value priced from `priceFromUSDCents`, the dimensions, both sales channels,
// and stock at the warehouse. The Payload sync then writes each product's
// document, and Payload's content seed (`pnpm --filter @acme/payload
// seed:content`) fills in the photographs, design note, category and
// collection by handle.
//
// Run after `pnpm seed` (the store). A product whose handle exists is left
// alone, so a second run creates nothing. Workflows from @medusajs/core-flows:
// createProductsWorkflow (dist/product/workflows/create-products.js) and
// createInventoryLevelsWorkflow (dist/inventory/workflows/create-inventory-levels.js).
import { readFileSync } from "node:fs"
import path from "node:path"

import type { ExecArgs, MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import {
  batchLinkProductsToCollectionWorkflow,
  createCollectionsWorkflow,
  createInventoryLevelsWorkflow,
  createProductCategoriesWorkflow,
  createProductsWorkflow,
} from "@medusajs/medusa/core-flows"

import { STORE } from "./seed"
import { seedSamples } from "./seed-samples"

export type CatalogProduct = {
  slug: string
  title: string
  category?: string
  /** The collection's title, e.g. "Soft Forms"; its handle is {@link collectionHandle} of it. */
  collection?: string
  priceFromUSDCents: number
  dimensionsMm: { width: number; depth: number; height: number }
  materialOptions: string[]
}

export const MATERIAL_OPTION = "Material"
/** Units on hand per variant at the warehouse. A seed value; merchants set real stock in Medusa. */
export const SEED_STOCK = 10

/** packages/assets/seed/products.json, the asset pack's catalog (docs/SOURCE_PROVENANCE.md). */
export function readCatalog(file = process.env.CATALOG_PATH || path.resolve(process.cwd(), "../../packages/assets/seed/products.json")): CatalogProduct[] {
  return JSON.parse(readFileSync(file, "utf8")) as CatalogProduct[]
}

/** "Soft Forms" to "soft-forms": the handle the storefront's /collections/[slug] route reads. */
export const collectionHandle = (title: string) => title.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")

/** "ivory-boucle" to "Ivory boucle". */
const label = (key: string) => key.charAt(0).toUpperCase() + key.slice(1).replace(/-/g, " ")

export async function seedCatalog(container: MedusaContainer, catalog: CatalogProduct[] = readCatalog()): Promise<{ created: number; skipped: number }> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const productService = container.resolve(Modules.PRODUCT)
  const salesChannelService = container.resolve(Modules.SALES_CHANNEL)
  const fulfillmentService = container.resolve(Modules.FULFILLMENT)
  const stockLocationService = container.resolve(Modules.STOCK_LOCATION)

  const channels = await salesChannelService.listSalesChannels({ name: Object.values(STORE.channels).map((c) => c.name) })
  const [profile] = await fulfillmentService.listShippingProfiles({ type: "default" })
  const [location] = await stockLocationService.listStockLocations({ name: STORE.stockLocation.name })
  if (channels.length === 0 || !profile || !location) throw new Error("Run `pnpm seed` first: the catalog needs the sales channels, shipping profile and warehouse.")

  const existing = new Set((await productService.listProducts({ handle: catalog.map((p) => p.slug) }, { select: ["handle"] })).map((p) => p.handle))
  const missing = catalog.filter((p) => !existing.has(p.slug))
  // Categories are seeded only for new sample products. A second run never
  // rewrites an existing merchant's catalog or their category choices.
  const handles = [...new Set(missing.flatMap((p) => p.category ? [p.category] : []))]
  const categoryIds = new Map<string, string>()
  if (handles.length > 0) {
    for (const category of await productService.listProductCategories({ handle: handles })) categoryIds.set(category.handle, category.id)
    const categories = handles.filter((handle) => !categoryIds.has(handle)).map((handle) => ({ handle, name: label(handle), is_active: true, is_internal: false }))
    if (categories.length > 0) {
      const { result } = await createProductCategoriesWorkflow(container).run({ input: { product_categories: categories } })
      for (const category of result) categoryIds.set(category.handle, category.id)
    }
  }
  let created = 0
  for (const item of missing) {
    // Medusa stores amounts in the currency's main unit (docs/evidence/P3-0/AUDIT.md, F2).
    const amount = item.priceFromUSDCents / 100
    const categoryId = item.category ? categoryIds.get(item.category) : undefined
    const { result } = await createProductsWorkflow(container).run({
      input: {
        products: [
          {
            title: item.title,
            handle: item.slug,
            status: "published",
            width: item.dimensionsMm.width,
            length: item.dimensionsMm.depth,
            height: item.dimensionsMm.height,
            shipping_profile_id: profile.id,
            sales_channels: channels.map((c) => ({ id: c.id })),
            ...(categoryId ? { category_ids: [categoryId] } : {}),
            options: [{ title: MATERIAL_OPTION, values: item.materialOptions }],
            variants: item.materialOptions.map((material) => ({
              title: label(material),
              sku: `${item.slug}-${material}`,
              options: { [MATERIAL_OPTION]: material },
              manage_inventory: true,
              prices: [{ currency_code: STORE.currency, amount }],
            })),
          },
        ],
      },
    })
    const { data: variants } = await query.graph({
      entity: "product_variant",
      fields: ["id", "inventory_items.inventory_item_id"],
      filters: { product_id: result[0]!.id },
    })
    const levels = (variants as { inventory_items?: { inventory_item_id: string }[] | null }[]).flatMap((v) =>
      (v.inventory_items ?? []).map((i) => ({ inventory_item_id: i.inventory_item_id, location_id: location.id, stocked_quantity: SEED_STOCK })),
    )
    if (levels.length > 0) await createInventoryLevelsWorkflow(container).run({ input: { inventory_levels: levels } })
    created++
  }
  if (created > 0) logger.info(`seed: created ${created} catalog products`)
  return { created, skipped: catalog.length - missing.length }
}

/**
 * The catalog's collections in Medusa (Soft Forms, Walnut Line and four
 * more), each holding the products the asset pack puts in it. The
 * storefront's collection landing reads the collection and its pieces from
 * here and the words and photographs from Payload. Fills only gaps: a
 * collection whose handle exists is kept, and a product a merchant already
 * put in a collection stays there. Workflows from @medusajs/core-flows:
 * createCollectionsWorkflow (dist/product/workflows/create-collections.js) and
 * batchLinkProductsToCollectionWorkflow (dist/product/workflows/batch-link-products-collection.js).
 */
export async function seedCollections(container: MedusaContainer, catalog: CatalogProduct[] = readCatalog()): Promise<{ created: number; linked: number }> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const productService = container.resolve(Modules.PRODUCT)
  const titles = new Map<string, string>()
  for (const item of catalog) if (item.collection) titles.set(collectionHandle(item.collection), item.collection)
  if (titles.size === 0) return { created: 0, linked: 0 }

  const ids = new Map<string, string>()
  for (const found of await productService.listProductCollections({ handle: [...titles.keys()] })) ids.set(found.handle, found.id)
  const missing = [...titles].filter(([handle]) => !ids.has(handle)).map(([handle, title]) => ({ handle, title }))
  if (missing.length > 0) {
    const { result } = await createCollectionsWorkflow(container).run({ input: { collections: missing } })
    for (const created of result) ids.set(created.handle, created.id)
  }

  const products = await productService.listProducts({ handle: catalog.flatMap((p) => p.collection ? [p.slug] : []) }, { select: ["id", "handle", "collection_id"] })
  const byHandle = new Map(catalog.map((p) => [p.slug, p]))
  const add = new Map<string, string[]>()
  for (const product of products) {
    if (product.collection_id) continue
    const title = byHandle.get(product.handle)?.collection
    const id = title ? ids.get(collectionHandle(title)) : undefined
    if (id) add.set(id, [...(add.get(id) ?? []), product.id])
  }
  let linked = 0
  for (const [id, productIds] of add) {
    await batchLinkProductsToCollectionWorkflow(container).run({ input: { id, add: productIds } })
    linked += productIds.length
  }
  if (missing.length > 0 || linked > 0) logger.info(`seed: created ${missing.length} collections, put ${linked} products in them`)
  return { created: missing.length, linked }
}

export default async function seedCatalogScript({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const catalog = readCatalog()
  const result = await seedCatalog(container, catalog)
  const collections = await seedCollections(container, catalog)
  // M4: material samples, one variant per material in the catalog.
  const samples = await seedSamples(container, catalog)
  logger.info(`seed-catalog: done ${JSON.stringify({ ...result, collections, samples })}`)
}
