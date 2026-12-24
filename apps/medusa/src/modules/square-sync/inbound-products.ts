import { createHash } from "node:crypto"
import type { MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import { createProductsWorkflow, createProductVariantsWorkflow, setProductProductOptionsWorkflow, updateProductsWorkflow, updateProductVariantsWorkflow } from "@medusajs/medusa/core-flows"

import type { CatalogObject } from "./api"
import { toMinorUnits, type Binding } from "./engine"

const OPTION = "Variation"
export type CatalogReferences = { images: Map<string, string>; categoriesById: Map<string, string> }

function catalogPrefix(binding: Binding) {
  return JSON.stringify(["square", binding.organization_id, binding.merchant_id]).slice(0, -1) + ","
}

/** ListCatalog omits deleted items. Only retire products created from this exact merchant after a complete snapshot. */
export async function hideMissingSquareItems(container: MedusaContainer, binding: Binding, ids: Set<string>) {
  const prefix = catalogPrefix(binding)
  const pattern = prefix.replace(/[\\_%]/g, char => "\\" + char) + "%"
  const products = container.resolve(Modules.PRODUCT)
  const missing: string[] = []
  for (let skip = 0; ; skip += 100) {
    const page = await products.listProducts({ status: "published", external_id: { $like: pattern } }, { select: ["id", "external_id"], take: 100, skip, order: { id: "ASC" } })
    for (const row of page) {
      if (row.external_id?.startsWith(prefix) && !ids.has(row.external_id)) missing.push(row.id)
    }
    if (page.length < 100) break
  }
  for (let i = 0; i < missing.length; i += 100) {
    await updateProductsWorkflow(container).run({ input: { products: missing.slice(i, i + 100).map(id => ({ id, status: "draft" })) } })
  }
}

export const squareItemKey = (binding: Binding, id: string) => catalogPrefix(binding) + JSON.stringify(id) + "]"
export type CatalogLocation = { square_location_id: string; sales_channel_id: string }
type LocationScope = { present_at_all_locations?: boolean; present_at_location_ids?: string[]; absent_at_location_ids?: string[] }
const present = (scope: LocationScope, location: string) => scope.present_at_all_locations === false
  ? Boolean(scope.present_at_location_ids?.includes(location))
  : !scope.absent_at_location_ids?.includes(location)

export async function syncSquareItem(container: MedusaContainer, binding: Binding, item: CatalogObject, locations: CatalogLocation[], mapped: ReadonlyMap<string, string>, refs: CatalogReferences) {
  const products = container.resolve(Modules.PRODUCT)
  const data = item.item_data
  if (!data?.name || !item.version) return []
  const externalId = squareItemKey(binding, item.id)
  const [product] = await products.listProducts({ external_id: externalId }, { relations: ["options", "options.values", "variants"] })
  const channels = [...new Set(locations.filter(l => present(item, l.square_location_id)).map(l => l.sales_channel_id))]
  const incoming = (data.variations ?? []).filter(v => !v.is_deleted && v.item_variation_data)
  if (data.is_archived || item.is_deleted || !channels.length) {
    if (product && product.status === "published" && item.version >= Number(product.metadata?.square_version ?? 0)) {
      await updateProductsWorkflow(container).run({ input: { products: [{ id: product.id, status: "draft", metadata: { ...product.metadata, square_version: item.version } }] } })
    }
    return []
  }
  if (!incoming.length) return []
  // A staff-created mapping is authoritative even when the target variant has no SKU
  // (or belongs to a product whose external_id was not created by this importer).
  // Never publish a second Square-owned product for an item that already contains
  // a variation linked to a different Medusa product.
  const linkedIncoming = incoming.filter(v => mapped.has(v.id))
  if (linkedIncoming.some(v => {
    const linkedVariantId = mapped.get(v.id)
    return !product || !product.variants.some(row => row.id === linkedVariantId && row.metadata?.square_variation_id === v.id)
  })) return []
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
  const imageUrls = (data.image_ids ?? []).flatMap(id => refs.images.get(id) ?? [])
  const categoryIds = (data.categories ?? []).flatMap(c => refs.categoriesById.get(c.id) ?? [])
  const media = { thumbnail: imageUrls[0] ?? null, images: imageUrls.map(url => ({ url })) }
  const mediaKey = JSON.stringify(imageUrls)
  let productId = product?.id
  if (!product) {
    const [profile] = await container.resolve(Modules.FULFILLMENT).listShippingProfiles({ type: "default" }, { take: 1 })
    const { result } = await createProductsWorkflow(container).run({ input: { products: [{
      title: data.name, description: data.description_plaintext ?? data.description, external_id: externalId,
      handle: `square-${createHash("sha256").update(externalId).digest("hex").slice(0, 32)}`,
      status: "published", sales_channels: channels.map(id => ({ id })), shipping_profile_id: profile?.id,
      metadata: { square_version: item.version, square_media: mediaKey }, category_ids: categoryIds, ...media, options: [{ title: OPTION, values: variants.map(v => v.options[OPTION]) }], variants,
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
      if (item.version > currentVersion || product.metadata?.square_media !== mediaKey) {
        // Variations removed in Square lose their sale prices. Keep their identities for order history.
        const removed = product.variants.filter(row => row.metadata?.square_variation_id && !incoming.some(v => v.id === row.metadata?.square_variation_id))
        if (removed.length) await updateProductVariantsWorkflow(container).run({ input: { product_variants: removed.map(row => ({ id: row.id, prices: [] })) } })
        await updateProductsWorkflow(container).run({ input: { products: [{ id: product.id, title: data.name, description: data.description_plaintext ?? data.description ?? null, category_ids: categoryIds, ...(product.metadata?.square_media !== mediaKey ? media : {}), metadata: { ...product.metadata, square_version: item.version, square_media: mediaKey } }] } })
      }
    }
  }
  // Medusa may retain removed variants for order history. Fetch the complete
  // resulting variant set in bounded pages so retained rows can never crowd
  // newly-created Square variations out of the registration result.
  const query = container.resolve("query")
  const firstPage = await query.graph({
    entity: "product_variant",
    filters: { product_id: productId },
    fields: ["id", "sku", "metadata", "inventory_items.inventory_item_id"],
    pagination: { take: 100, skip: 0 },
  })
  // Infer the graph's actual ProductVariant result type (including optional
  // fields) rather than narrowing it to a hand-written approximation.
  const rows: typeof firstPage.data = [...firstPage.data]
  for (let skip = 100; ; skip += 100) {
    const page = await query.graph({
      entity: "product_variant",
      filters: { product_id: productId },
      fields: ["id", "sku", "metadata", "inventory_items.inventory_item_id"],
      pagination: { take: 100, skip },
    })
    rows.push(...page.data)
    if (page.data.length < 100) break
  }
  return rows.flatMap(row => {
    const v = incoming.find(v => v.id === row.metadata?.square_variation_id)
    return v ? [{ squareItemId: item.id, squareVariationId: v.id, squareVersion: String(v.version), sku: row.sku, variantId: row.id, inventoryItemId: row.inventory_items?.[0]?.inventory_item_id ?? null, source: "square_import" as const }] : []
  })
}
