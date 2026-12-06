import { createHash } from "node:crypto"
import type { MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import { createProductsWorkflow, createProductVariantsWorkflow, setProductProductOptionsWorkflow, updateProductsWorkflow, updateProductVariantsWorkflow } from "@medusajs/medusa/core-flows"

import type { CatalogObject } from "./api"
import { toMinorUnits, type Binding } from "./engine"

const OPTION = "Variation"
export type CatalogLocation = { square_location_id: string; sales_channel_id: string }
type LocationScope = { present_at_all_locations?: boolean; present_at_location_ids?: string[]; absent_at_location_ids?: string[] }
const present = (scope: LocationScope, location: string) => scope.present_at_all_locations === false
  ? Boolean(scope.present_at_location_ids?.includes(location))
  : !scope.absent_at_location_ids?.includes(location)

export async function syncSquareItem(container: MedusaContainer, binding: Binding, item: CatalogObject, locations: CatalogLocation[]) {
  const products = container.resolve(Modules.PRODUCT)
  const data = item.item_data
  if (!data?.name || !item.version) return []
  const externalId = JSON.stringify(["square", binding.organization_id, binding.merchant_id, item.id])
  const [product] = await products.listProducts({ external_id: externalId }, { relations: ["options", "options.values", "variants"] })
  const channels = [...new Set(locations.filter(l => present(item, l.square_location_id)).map(l => l.sales_channel_id))]
  const incoming = (data.variations ?? []).filter(v => !v.is_deleted && v.item_variation_data)
  if (data.is_archived || item.is_deleted) {
    if (product && product.status === "published" && item.version >= Number(product.metadata?.square_version ?? 0)) {
      await updateProductsWorkflow(container).run({ input: { products: [{ id: product.id, status: "draft", metadata: { ...product.metadata, square_version: item.version } }] } })
    }
    return []
  }
  if (!incoming.length || !channels.length) return []
  const skus = incoming.flatMap(v => v.item_variation_data?.sku ? [v.item_variation_data.sku] : [])
  const collisions = skus.length ? await products.listProductVariants({ sku: skus }, { select: ["product_id", "sku", "metadata"], take: skus.length }) : []
  if (new Set(skus).size !== skus.length || collisions.some(v => v.product_id !== product?.id || !incoming.some(row => row.id === v.metadata?.square_variation_id && row.item_variation_data?.sku === v.sku))) {
    // Existing merchant-authored products continue through the SKU mapping pass.
    return []
  }
  const names = incoming.map(v => v.item_variation_data?.name?.trim() || "Regular")
  const variants = incoming.map((v, index) => {
    const value = v.item_variation_data!
    const name = names[index]!
    const option = names.indexOf(name) === names.lastIndexOf(name) ? name : `${name} (${v.id})`
    const money = value.pricing_type === "VARIABLE_PRICING" ? undefined : value.price_money
    const prices = money && Number.isSafeInteger(money.amount) && money.amount >= 0
      ? [{ currency_code: money.currency.toLowerCase(), amount: money.amount / toMinorUnits(1, money.currency) }] : []
    return { title: name, sku: value.sku || null, options: { [OPTION]: option }, prices, metadata: { square_variation_id: v.id, square_version: v.version }, manage_inventory: value.track_inventory !== false }
  })
  let productId = product?.id
  if (!product) {
    const [profile] = await container.resolve(Modules.FULFILLMENT).listShippingProfiles({ type: "default" }, { take: 1 })
    const { result } = await createProductsWorkflow(container).run({ input: { products: [{
      title: data.name, description: data.description_plaintext ?? data.description, external_id: externalId,
      handle: `square-${createHash("sha256").update(externalId).digest("hex").slice(0, 32)}`,
      status: "published", sales_channels: channels.map(id => ({ id })), shipping_profile_id: profile?.id,
      metadata: { square_version: item.version }, options: [{ title: OPTION, values: variants.map(v => v.options[OPTION]) }], variants,
    }] } })
    productId = result[0]!.id
  } else {
    // Publication and sales-channel membership belong to the merchant after the first import.
    const currentVersion = Number(product.metadata?.square_version ?? 0)
    if (item.version >= currentVersion) {
      const option = product.options.find(o => o.title === OPTION)
      if (!option) throw new Error("The imported Square product is missing its variation option")
      const add = variants.filter(v => !option.values.some(o => o.value === v.options[OPTION])).map(v => ({ value: v.options[OPTION] }))
      if (add.length) await setProductProductOptionsWorkflow(container).run({ input: { product_id: product.id, update: [{ product_option_id: option.id, add }] } })
      for (const v of variants) {
        const existing = product.variants.find(row => row.metadata?.square_variation_id === v.metadata.square_variation_id)
        if (!existing) {
          await createProductVariantsWorkflow(container).run({ input: { product_variants: [{ ...v, product_id: product.id }] } })
        } else if (v.metadata.square_version > Number(existing.metadata?.square_version ?? 0)) {
          await updateProductVariantsWorkflow(container).run({ input: { product_variants: [{ ...v, id: existing.id, metadata: { ...existing.metadata, ...v.metadata } }] } })
        }
      }
      if (item.version > currentVersion) {
        // Variations removed in Square lose their sale prices. Keep their identities for order history.
        const removed = product.variants.filter(row => row.metadata?.square_variation_id && !incoming.some(v => v.id === row.metadata?.square_variation_id))
        if (removed.length) await updateProductVariantsWorkflow(container).run({ input: { product_variants: removed.map(row => ({ id: row.id, prices: [] })) } })
        await updateProductsWorkflow(container).run({ input: { products: [{ id: product.id, title: data.name, description: data.description_plaintext ?? data.description ?? null, metadata: { ...product.metadata, square_version: item.version } }] } })
      }
    }
  }
  const { data: rows } = await container.resolve("query").graph({
    entity: "product_variant", filters: { product_id: productId }, fields: ["id", "sku", "metadata", "inventory_items.inventory_item_id"],
    pagination: { take: Math.max(incoming.length, product?.variants.length ?? 0) },
  })
  return rows.flatMap(row => {
    const v = incoming.find(v => v.id === row.metadata?.square_variation_id)
    return v ? [{ squareItemId: item.id, squareVariationId: v.id, squareVersion: String(v.version), sku: row.sku, variantId: row.id, inventoryItemId: row.inventory_items?.[0]?.inventory_item_id ?? null, source: "square_import" as const }] : []
  })
}
