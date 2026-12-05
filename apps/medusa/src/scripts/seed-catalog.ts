// The asset pack's 50 products in Medusa (Prompt 3, M1): one "Material"
// option per product whose values are its `materialOptions`, one variant per
// value priced from `priceFromUSDCents`, the dimensions, both sales channels,
// and stock at the warehouse. The Payload sync then writes each product's
// document, and Payload's content seed (`pnpm --filter @acme/payload
// seed:content`) fills in the photographs, design note, category and
// collection by handle.
//
// Run after `pnpm seed` (the store). Existing products are left alone unless
// a prior seed left a draft awaiting its initial inventory. Workflows from @medusajs/core-flows:
// createProductsWorkflow (dist/product/workflows/create-products.js) and
// createInventoryLevelsWorkflow (dist/inventory/workflows/create-inventory-levels.js).
import { readFileSync } from "node:fs"
import path from "node:path"

import type { ExecArgs, MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { createInventoryLevelsWorkflow, createProductCategoriesWorkflow, createProductsWorkflow, updateProductsWorkflow } from "@medusajs/medusa/core-flows"

import { STORE } from "./seed"
import { finishCatalogSeedInventory, SEED_INVENTORY_LOCATION } from "./seed-catalog-inventory"
import { seedSamples } from "./seed-samples"

export type CatalogProduct = {
  slug: string
  title: string
  category?: string
  priceFromUSDCents: number
  dimensionsMm: { width: number; depth: number; height: number }
  materialOptions: string[]
  materialOptionOverrides?: Record<string, string>
}

export const MATERIAL_OPTION = "Material"
/** Units on hand per variant at the warehouse. A seed value; merchants set real stock in Medusa. */
export const SEED_STOCK = 10

/** packages/assets/seed/products.json, the asset pack's catalog (docs/SOURCE_PROVENANCE.md). */
export function readCatalog(file = process.env.CATALOG_PATH || path.resolve(process.cwd(), "../../packages/assets/seed/products.json")): CatalogProduct[] {
  return JSON.parse(readFileSync(file, "utf8")) as CatalogProduct[]
}

/** "ivory-boucle" to "Ivory boucle". */
const label = (key: string) => key.charAt(0).toUpperCase() + key.slice(1).replace(/-/g, " ")

export function physicalMaterial(item: Pick<CatalogProduct, "materialOptionOverrides">, legacy: string): string {
  return item.materialOptionOverrides?.[legacy] ?? legacy
}

export async function seedCatalog(container: MedusaContainer, catalog: CatalogProduct[] = readCatalog()): Promise<{ created: number; skipped: number }> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const productService = container.resolve(Modules.PRODUCT)
  const salesChannelService = container.resolve(Modules.SALES_CHANNEL)
  const fulfillmentService = container.resolve(Modules.FULFILLMENT)
  const stockLocationService = container.resolve(Modules.STOCK_LOCATION)
  const inventoryService = container.resolve(Modules.INVENTORY)

  const channels = await salesChannelService.listSalesChannels({ name: Object.values(STORE.channels).map((c) => c.name) })
  const [profile] = await fulfillmentService.listShippingProfiles({ type: "default" })
  const [location] = await stockLocationService.listStockLocations({ name: STORE.stockLocation.name })
  if (channels.length === 0 || !profile || !location) throw new Error("Run `pnpm seed` first: the catalog needs the sales channels, shipping profile and warehouse.")

  const existing = new Map((await productService.listProducts(
    { handle: catalog.map((p) => p.slug) },
    { select: ["id", "handle", "status", "metadata"], take: catalog.length },
  )).map((p) => [p.handle, p]))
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
  for (const item of catalog) {
    const prior = existing.get(item.slug)
    if (prior && (prior.status !== "draft" || prior.metadata?.[SEED_INVENTORY_LOCATION] !== location.id)) continue
    let productId = prior?.id
    if (!productId) {
      // Medusa stores amounts in the currency's main unit: 1250 is $1,250.00.
      const amount = item.priceFromUSDCents / 100
      const categoryId = item.category ? categoryIds.get(item.category) : undefined
      const { result } = await createProductsWorkflow(container).run({
        input: {
          products: [
            {
              title: item.title,
              handle: item.slug,
              status: "draft",
              metadata: { [SEED_INVENTORY_LOCATION]: location.id },
              width: item.dimensionsMm.width,
              length: item.dimensionsMm.depth,
              height: item.dimensionsMm.height,
              shipping_profile_id: profile.id,
              sales_channels: channels.map((c) => ({ id: c.id })),
              ...(categoryId ? { category_ids: [categoryId] } : {}),
              options: [{ title: MATERIAL_OPTION, values: item.materialOptions.map((material) => physicalMaterial(item, material)) }],
              variants: item.materialOptions.map((material) => ({
                title: label(physicalMaterial(item, material)),
                sku: `${item.slug}-${material}`,
                options: { [MATERIAL_OPTION]: physicalMaterial(item, material) },
                manage_inventory: true,
                prices: [{ currency_code: STORE.currency, amount }],
              })),
            },
          ],
        },
      })
      productId = result[0]!.id
      created++
    }
    const id = productId
    const { data: variants } = await query.graph({
      entity: "product_variant",
      fields: ["sku", "manage_inventory", "inventory_items.inventory_item_id"],
      filters: { product_id: id },
    })
    await finishCatalogSeedInventory({
      locationId: location.id,
      stockedQuantity: SEED_STOCK,
      skus: item.materialOptions.map((material) => `${item.slug}-${material}`),
      variants: variants as Parameters<typeof finishCatalogSeedInventory>[0]["variants"],
      findExisting: async (ids) => (await inventoryService.listInventoryLevels(
        { inventory_item_id: ids, location_id: location.id },
        { select: ["inventory_item_id"], take: ids.length },
      )).map((level) => level.inventory_item_id),
      createLevels: async (inventory_levels) => {
        await createInventoryLevelsWorkflow(container).run({ input: { inventory_levels } })
      },
      publish: async () => {
        await updateProductsWorkflow(container).run({
          input: { selector: { id, status: "draft" }, update: {
            status: "published",
            metadata: { ...prior?.metadata, [SEED_INVENTORY_LOCATION]: null },
          } },
        })
      },
    })
  }
  if (created > 0) logger.info(`seed: created ${created} catalog products`)
  return { created, skipped: catalog.length - missing.length }
}

export default async function seedCatalogScript({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const catalog = readCatalog()
  const result = await seedCatalog(container, catalog)
  // M4: material samples, one variant per material in the catalog.
  const samples = await seedSamples(container, catalog)
  logger.info(`seed-catalog: done ${JSON.stringify({ ...result, samples })}`)
}
