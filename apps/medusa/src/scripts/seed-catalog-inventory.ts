export const SEED_INVENTORY_LOCATION = "atelier_catalog_seed_pending_location"

interface SeedVariant {
  sku?: string | null
  manage_inventory?: boolean
  inventory_items?: { inventory_item_id: string }[] | null
}

export async function finishCatalogSeedInventory(options: {
  locationId: string
  stockedQuantity: number
  skus: readonly string[]
  variants: readonly SeedVariant[]
  findExisting: (ids: string[]) => Promise<readonly string[]>
  createLevels: (levels: { inventory_item_id: string; location_id: string; stocked_quantity: number }[]) => Promise<void>
  publish: () => Promise<void>
}) {
  const ids = new Set<string>()
  for (const sku of new Set(options.skus)) {
    const variant = options.variants.find((candidate) => candidate.sku === sku)
    if (!variant?.manage_inventory || !variant.inventory_items?.length) {
      throw new Error(`Cannot seed stock: expected Medusa inventory link for ${sku}.`)
    }
    for (const item of variant.inventory_items) ids.add(item.inventory_item_id)
  }
  const missing = new Set(ids)
  if (missing.size) {
    for (const id of await options.findExisting([...ids])) missing.delete(id)
    if (missing.size) {
      await options.createLevels(Array.from(missing, (inventory_item_id) => ({
        inventory_item_id,
        location_id: options.locationId,
        stocked_quantity: options.stockedQuantity,
      })))
    }
  }
  await options.publish()
}
