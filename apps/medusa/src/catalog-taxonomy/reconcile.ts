import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"

import { PAYLOAD_MODULE } from "../modules/payload"
import type PayloadModuleService from "../modules/payload/service"
import { type CatalogSnapshot, reconcileTaxonomyProjection } from "./projection"

const PAGE = 100

export async function runCatalogTaxonomySync(container: MedusaContainer) {
  if (process.env.PAYLOAD_TAXONOMY_SYNC_ENABLED !== "true") return null
  const payload = container.resolve<PayloadModuleService>(PAYLOAD_MODULE, { allowUnregistered: true })
  if (!payload?.isConfigured()) throw new Error("Taxonomy projection requires the existing Payload service account")
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const lock = container.resolve(Modules.LOCKING)
  return lock.execute("payload:catalog-taxonomy", async () => {
    async function all<R extends { id: string }>(entity: string, fields: string[]): Promise<R[]> {
      const rows: R[] = []
      let cursor: string | undefined
      do {
        const result = await query.graph({ entity, fields, filters: cursor ? { id: { $gt: cursor } } : {}, pagination: { take: PAGE, order: { id: "ASC" } } })
        const page = result.data as R[]
        rows.push(...page)
        if (rows.length > 20_000) throw new Error("Taxonomy snapshot exceeds safe reconciliation limit")
        if (page.length < PAGE) break
        const next = page.at(-1)?.id
        if (next === undefined || next === cursor) throw new Error("Taxonomy pagination did not advance")
        cursor = next
      } while (cursor)
      return rows
    }

    const [categories, collections, tags] = await Promise.all([
      all<CatalogSnapshot["categories"][number]>("product_category", ["id", "name", "handle", "parent_category_id", "rank", "is_active", "is_internal"]),
      all<CatalogSnapshot["collections"][number]>("product_collection", ["id", "title", "handle"]),
      all<CatalogSnapshot["tags"][number]>("product_tag", ["id", "value"]),
    ])
    const products = await all<CatalogSnapshot["products"][number]>("product", ["id", "title", "handle", "status", "collection_id", "categories.id", "tags.id", "images.id"])
    const existing = await payload.findAll("catalog-taxonomy", { sort: "externalKey" })
    return reconcileTaxonomyProjection(payload, { categories, collections, tags, products }, existing)
  }, { timeout: 60 })
}
