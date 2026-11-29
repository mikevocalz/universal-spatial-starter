// Material samples (Prompt 3, M4): one Medusa product, "Material samples",
// with a variant for every material the catalog offers, at a low flat price.
// They are ordinary products, so a sample goes through the same bag and
// checkout as a sofa, and the Payload sync gives the product a document like
// any other. Stock is not tracked: samples are swatches cut on demand.
//
// Run by `pnpm seed:catalog` after the catalog. A second run creates nothing.
// Workflow: createProductsWorkflow (@medusajs/core-flows dist/product/workflows/create-products.js).
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { createProductsWorkflow } from "@medusajs/medusa/core-flows"

import { MATERIAL_OPTION, type CatalogProduct } from "./seed-catalog"
import { STORE } from "./seed"

export const SAMPLES = {
  handle: "material-samples",
  title: "Material samples",
  /** $5.00 in Medusa's main unit (docs/evidence/M4/DECISIONS.md). */
  amount: 5,
  typeValue: "Material sample",
} as const

const label = (key: string) => key.charAt(0).toUpperCase() + key.slice(1).replace(/-/g, " ")

export async function seedSamples(container: MedusaContainer, catalog: Pick<CatalogProduct, "materialOptions">[]): Promise<{ productId: string; created: boolean }> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const productService = container.resolve(Modules.PRODUCT)
  const [existing] = await productService.listProducts({ handle: SAMPLES.handle }, { select: ["id"] })
  if (existing) return { productId: existing.id, created: false }

  const materials = [...new Set(catalog.flatMap((p) => p.materialOptions))].sort()
  if (!materials.length) throw new Error("The catalog names no materials, so there are no samples to seed.")
  const channels = await container.resolve(Modules.SALES_CHANNEL).listSalesChannels({ name: Object.values(STORE.channels).map((c) => c.name) })
  const [profile] = await container.resolve(Modules.FULFILLMENT).listShippingProfiles({ type: "default" })
  if (!channels.length || !profile) throw new Error("Run `pnpm seed` first: samples need the sales channels and shipping profile.")

  let [type] = await productService.listProductTypes({ value: SAMPLES.typeValue })
  if (!type) type = await productService.createProductTypes({ value: SAMPLES.typeValue })

  const { result } = await createProductsWorkflow(container).run({
    input: {
      products: [
        {
          title: SAMPLES.title,
          handle: SAMPLES.handle,
          status: "published",
          type_id: type.id,
          shipping_profile_id: profile.id,
          sales_channels: channels.map((c) => ({ id: c.id })),
          options: [{ title: MATERIAL_OPTION, values: materials }],
          variants: materials.map((material) => ({
            title: `${label(material)} sample`,
            sku: `sample-${material}`,
            options: { [MATERIAL_OPTION]: material },
            manage_inventory: false,
            prices: [{ currency_code: STORE.currency, amount: SAMPLES.amount }],
          })),
        },
      ],
    },
  })
  logger.info(`seed: created ${SAMPLES.title} with ${materials.length} materials`)
  return { productId: result[0]!.id, created: true }
}
